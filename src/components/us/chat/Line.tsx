"use client";
import { memo, useEffect, useLayoutEffect, useRef, useState } from "react";
import { burst } from "@/lib/burst";
import { dateFormat, formatDay, localDay } from "@/lib/dates";
import { reactTo } from "@/lib/duo/store";
import { EVENTS, magicOf, onlyEmoji, pieces, timed, together } from "@/lib/duo/chat";
import { holdStill } from "@/lib/feel";
import { show } from "@/lib/duo/overlay";
import { questionFor, questionText } from "@/lib/duo/questions";
import type { Bloom, MealSlot, Post } from "@/lib/duo/types";
import { useSwipe } from "@/lib/useSwipe";
import { Icon } from "../../Icon";
import { vibrate } from "../../ui";
import { Bean, isFace } from "../Bean";
import { DayFlower } from "../Garden";
import { Letter } from "../night/art";
import { Photo } from "../parts";
import { lookAt } from "../pea/stage";
import type { Us } from "../useUs";
import { VoiceBody } from "../Voice";
import { Event } from "./Event";
import { nameOf, StickerOf } from "./Sticker";

const LOVE = "❤️";
const KIND_NAMES = { "kind.agreed": 1, "kind.game": 1, "kind.plates": 1, "kind.kebab": 1 } as const;

const CLOCK = { hour: "2-digit", minute: "2-digit" } as const;
export const timeOf = (us: Us, iso: string): string => dateFormat(us.lang === "ar" ? "ar-IQ-u-nu-latn" : "en-GB", CLOCK).format(new Date(iso));
/** A time for today, a date for anything older. */
export function when(us: Us, iso: string): string {
  const day = localDay(iso);
  return day === us.today ? timeOf(us, iso) : formatDay(day, { day: "numeric", month: "short" });
}

export function gist(us: Us, p: Post): string {
  if (p.gone_at) return us.w("chat.gone");
  return p.body ?? (p.kind === "photo" ? us.w("chat.photo") : p.kind === "sticker" ? us.w("chat.stickers") : p.kind === "voice" ? us.w("voice")
    // Something the two did, answered from its own screen: the question itself, or which meal it was.
    : p.kind === "reveal" ? (p.meta as Record<string, string>).kind === "question" ? questionText(questionFor(us.s.couple?.id ?? "", String((p.meta as Record<string, string>).day)), us.lang) : us.w(`slot.${(p.meta as Record<string, string>).slot as MealSlot}`) : "");
}

/** What was written, with its web addresses to tap. */
function Words({ text, held }: { text: string; held: () => boolean }) {
  return pieces(text).map((x, i) => (x.href
    ? <a key={i} href={x.href} target="_blank" rel="noopener noreferrer" dir="ltr" onClick={(e) => { e.stopPropagation(); if (held()) e.preventDefault(); }}>{x.text.replace(/^https?:\/\/(www\.)?/i, "").replace(/\/$/, "")}</a>
    : x.text));
}

type Props = {
  us: Us; p: Post; prev?: Post; next?: Post;
  /** Everything from here on came in since I last looked. */ fresh: boolean;
  /** They have read up to and including this one. */ theyAreHere: boolean;
  /** The photos that were sent along with it, in the same go. */ more: Post[];
  onMenu: (p: Post) => void; onZoom: (p: Post) => void; onReply: () => void; onJump: (id: string) => void;
};

/** Two taps this close together are one heart. */
const TWICE = 240;

/**
 * A line is drawn again only when something it shows has changed. Without this every letter typed below
 * draws all eighty again. What the two did together looks at much more, so that one always follows along.
 */
const same = (a: Props, b: Props): boolean => {
  const x = a.us.s, y = b.us.s;
  return a.p === b.p && a.more.length === b.more.length && a.more.every((m, i) => m === b.more[i]) && a.prev === b.prev && a.next === b.next && a.fresh === b.fresh && a.theyAreHere === b.theyAreHere
    && a.us.lang === b.us.lang && a.us.today === b.us.today && a.us.myRole === b.us.myRole && a.us.theirRole === b.us.theirRole && a.us.name === b.us.name
    && (x === y || (!EVENTS.has(a.p.kind) && x.me === y.me && x.members === y.members && x.reacts === y.reacts && x.stickers === y.stickers && x.online === y.online && (!a.p.reply_to || x.posts === y.posts)));
};

/** The day the messages under it are from. It stays in sight while they pass, and carries the flower the two grew that day. */
export function DayMark({ us, day, bloom }: { us: Us; day: string; bloom?: Bloom }) {
  const { w, today } = us, kind = bloom?.kind && `kind.${bloom.kind}` in KIND_NAMES ? w(`kind.${bloom.kind}` as keyof typeof KIND_NAMES) : null;
  const name = <span>{bloom && <DayFlower day={day} kind={bloom.kind} size={34} bare />}<b>{day === today ? w("me.today") : formatDay(day, { weekday: "long", day: "numeric", month: "long" })}{kind && <small>{kind}</small>}</b></span>;
  return bloom ? <button className="c-date" data-bloom onClick={() => { vibrate("tap"); show({ k: "day", day }); }}>{name}</button> : <p className="c-date">{name}</p>;
}

export const Line = memo(function Line({ us, p, prev, next, fresh, theyAreHere, more, onMenu, onZoom, onReply, onJump }: Props) {
  const { s, w, them } = us;
  const mine = p.author === s.me;
  const role = s.members.find((m) => m.user_id === p.author)?.role ?? us.theirRole;
  const all = [p, ...more], end = all[all.length - 1];
  const react = p.gone_at ? [] : s.reacts.filter((r) => all.some((x) => x.id === r.post_id) && (isFace(r.face) || onlyEmoji(r.face) === 1));
  const quoted = p.reply_to ? s.posts.find((x) => x.id === p.reply_to) : undefined;
  const event = EVENTS.has(p.kind);
  const day = localDay(p.created_at);
  const before = !fresh && !!prev && localDay(prev.created_at) === day && together(prev, p), after = !!next && localDay(next.created_at) === day && together(end, next);
  // Only what arrives while you watch makes an entrance; what was already there just stands there.
  const [born] = useState(() => Date.now() - Date.parse(p.created_at) < 5000);
  const row = useRef<HTMLDivElement>(null);
  const magic = born && p.kind === "text" && !p.gone_at ? magicOf(p.body) : null;
  useEffect(() => {
    if (!born) return;
    lookAt(row.current, 1.6);
    if (!magic) return;
    const id = setTimeout(() => { burst(row.current?.querySelector(".u-bub, .c-emoji"), role, 18, magic); if (!mine) vibrate("done"); }, 260);
    return () => clearTimeout(id);
    // Once, as it lands.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [born]);
  // Mine flies up from where it was written. Counted after the page has moved to its end, before anything is painted.
  useLayoutEffect(() => {
    if (!born || !mine || holdStill()) return;
    queueMicrotask(() => {
      const el = row.current?.querySelector<HTMLElement>(".u-bub, .c-emoji, .u-pic, .c-wall, .sk-one, .bean"), from = document.querySelector(p.kind === "sticker" ? ".c-quick, .u-compose" : ".u-compose .u-write, .u-compose")?.getBoundingClientRect(), to = el?.getBoundingClientRect();
      if (!el || !from || !to || !to.width) return;
      row.current!.dataset.flown = "";
      const x = from.left + from.width / 2 - (to.left + to.width / 2), y = from.top + from.height / 2 - (to.top + to.height / 2);
      el.animate([{ transform: `translate(${x}px, ${y}px) scale(${p.kind === "sticker" ? 0.45 : 0.92})`, opacity: 0.4 }, { opacity: 1, offset: 0.3 }, { transform: "none" }], { duration: 340, easing: "cubic-bezier(0.25, 1.25, 0.4, 1)" });
    });
    // Once, as it leaves.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [born]);
  const hold = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const held = useRef(false);
  useSwipe(row, event || p.gone_at ? null : onReply, () => { clearTimeout(hold.current); held.current = true; });
  const press = (which: Post = p) => ({
    onPointerDown: () => { held.current = false; hold.current = setTimeout(() => { held.current = true; onMenu(which); }, 380); },
    onPointerUp: () => clearTimeout(hold.current),
    onPointerLeave: () => clearTimeout(hold.current),
    onPointerCancel: () => clearTimeout(hold.current),
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  });
  // One tap opens what can be done with it, two put a heart on it.
  const once = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(once.current), []);
  const heart = () => {
    const on = !s.reacts.some((r) => r.post_id === p.id && r.user_id === s.me && r.face === LOVE);
    vibrate(on ? "confirm" : "off");
    reactTo(p.id, LOVE);
    if (on) burst(row.current?.querySelector(".u-bub, .c-emoji, .sk-one, .bean"), us.myRole, 12, "love");
  };
  const tapped = () => {
    if (held.current) return;
    if (once.current) { clearTimeout(once.current); once.current = undefined; if (!p.waiting) heart(); return; }
    once.current = setTimeout(() => { once.current = undefined; onMenu(p); }, TWICE);
  };
  const tap = (go: () => void) => ({
    ...press(), role: "button", tabIndex: 0,
    onClick: tapped,
    onKeyDown: (e: React.KeyboardEvent) => { if (e.key === "Enter" && e.target === e.currentTarget) go(); },
  });
  const quote = quoted && (
    <span className="u-quote c-to" data-role={s.members.find((m) => m.user_id === quoted.author)?.role} onClick={(e) => { e.stopPropagation(); if (!held.current) onJump(quoted.id); }}>
      {quoted.kind === "photo" && !quoted.gone_at && <Photo path={quoted.photo} />}
      {quoted.kind === "sticker" && !quoted.gone_at ? <StickerOf us={us} meta={quoted.meta} role={s.members.find((m) => m.user_id === quoted.author)?.role ?? us.theirRole} mine={quoted.author === s.me} k={0.42} /> : <span dir="auto">{gist(us, quoted)}</span>}
    </span>
  );
  const body = () => {
    if (p.gone_at) return <div className="u-bub u-bub-gone">{w("chat.gone")}</div>;
    if (p.kind === "photo") {
      const [pw, ph] = [Number(p.meta.w), Number(p.meta.h)];
      const cap = p.body && <span className="c-cap" dir="auto" {...tap(() => onMenu(p))}><Words text={p.body} held={() => held.current} /></span>;
      if (more.length) {
        const wall = <div className="c-wall" data-n={Math.min(4, all.length)}>{all.slice(0, 4).map((x, i) => <button key={x.id} id={i ? `m-${x.id}` : undefined} {...press(x)} onClick={() => !held.current && onZoom(x)} aria-label={w("chat.photo")}><Photo path={x.photo} />{i === 3 && all.length > 4 && <b className="u-num" dir="ltr">+{all.length - 4}</b>}</button>)}{all.slice(4).map((x) => <i key={x.id} id={`m-${x.id}`} />)}</div>;
        return p.body || quote ? <div className={`u-bub u-bub-${role} c-shot`}>{quote}{wall}{cap}</div> : wall;
      }
      const pic = <button className="u-pic" style={pw > 0 && ph > 0 ? { aspectRatio: String(Math.min(1.6, Math.max(0.75, pw / ph))) } : undefined} {...press()} onClick={() => !held.current && onZoom(p)} aria-label={w("chat.photo")}><Photo path={p.photo} /></button>;
      if (!p.body && !quote) return pic;
      return <div className={`u-bub u-bub-${role} c-shot`}>{quote}{pic}{cap}</div>;
    }
    if (p.kind === "voice") return <div className={`u-bub u-bub-${role}`} {...press()}>{quote}<VoiceBody us={us} p={p} held={() => held.current} /></div>;
    if (p.kind === "sticker") {
      // Whoever made it took it away: it is gone from here, too.
      if (typeof p.meta.own === "string" && s.stickers.some((x) => x.id === p.meta.own && x.gone_at)) return <div className="u-bub u-bub-gone">{w("sk.gone")}</div>;
      return <>{quote && <div className={`u-bub u-bub-${role} c-only`}>{quote}</div>}<button className="sk-one" {...press()} onClick={tapped} aria-label={nameOf(us, p.meta)}><StickerOf us={us} meta={p.meta} role={role} mine={mine} className={born ? "" : "u-pop"} /></button></>;
    }
    const big = p.kind === "text" && !quote && !p.meta.night && !p.meta.later ? onlyEmoji(p.body) : 0;
    if (big) return <button className="c-emoji" data-n={big} {...press()} onClick={tapped}>{p.body}</button>;
    return (
      <div className={`u-bub u-bub-${role}`} {...tap(() => onMenu(p))}>
        {quote}
        {typeof p.meta.later === "string" && <span className="u-quote nt-quote l-from"><Letter role={role} size={26} />{w("later.from", { when: formatDay(localDay(p.meta.later), { day: "numeric", month: "long" }) })}</span>}
        {!!p.meta.night && <span className="u-quote nt-quote"><Letter role={role} size={26} />{w("night.from")}</span>}
        {(p.kind === "todo" || p.kind === "workout") && <span className="u-quote" style={{ fontWeight: 700 }}>{w(p.kind === "todo" ? "post.todo" : "post.workout")}</span>}
        <span className="c-text" dir="auto"><Words text={p.body ?? ""} held={() => held.current} /></span>
      </div>
    );
  };
  const kept = all.some((x) => x.meta.kept), edited = !!p.meta.edited, told = timed(end, next) || (end.waiting && !s.online);
  const read = mine && !!them?.read_at && Date.parse(end.created_at) <= Date.parse(them.read_at);
  const foot = !p.gone_at && (told || kept || edited || theyAreHere || react.length > 0);
  return (
    <>
      {fresh && <p id="c-new" className="c-new">{w("chat.new")}</p>}
      {event ? <Event us={us} p={p} /> : (
        <div ref={row} id={`m-${p.id}`} data-before={before || undefined} data-after={after || undefined} className={`u-msg ${p.kind === "sticker" ? "u-live" : ""} ${born ? "u-born" : ""} ${mine ? "u-msg-me" : ""} ${before ? "" : "u-turn"} ${end.waiting ? "u-wait" : ""}`}>
          <span className="c-swipe" aria-hidden><Icon name="reply" className="size-5" /></span>
          {body()}
          {foot && (
            <span className="c-under">
              {react.map((r) => !isFace(r.face) ? (onlyEmoji(r.face) === 1 ? <span key={r.post_id + r.user_id + r.face} className="u-react c-emo u-pop" data-role={s.members.find((m) => m.user_id === r.user_id)?.role ?? role}>{r.face}</span> : null) : <span key={r.post_id + r.user_id + r.face} className="u-react u-pop u-live"><Bean role={s.members.find((m) => m.user_id === r.user_id)?.role ?? role} face={r.face} size={34} bust /></span>)}
              {(told || kept || edited || theyAreHere) && (
                <small className="c-time">
                  {kept && <Icon name="star" className="c-star" />}
                  {edited && <span>{w("chat.edited")}</span>}
                  {end.waiting && !s.online ? <span>{w("chat.waiting")}</span> : told && <bdi className="u-num">{timeOf(us, end.created_at)}</bdi>}
                  {told && mine && !read && !end.waiting && <Icon name="check" className="c-sent" />}
                  {theyAreHere && <span key={p.id} className="c-eyes u-live" role="img" aria-label={w("chat.read")}><Bean role={us.theirRole} face="calm" size={24} bust /></span>}
                </small>
              )}
            </span>
          )}
        </div>
      )}
    </>
  );
}, same);
