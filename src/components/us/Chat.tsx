"use client";
import Link from "next/link";
import { useDraft } from "@/lib/drafts";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { formatDay, toDay } from "@/lib/dates";
import { show } from "@/lib/duo/overlay";
import { questionFor, questionText } from "@/lib/duo/questions";
import { later, loadOlder, post, sendLive, setPlace } from "@/lib/duo/store";
import type { Bloom, MealSlot, Post, Role } from "@/lib/duo/types";
import { playVoice, stopVoice, useVoice, whenEnded } from "@/lib/duo/voice";
import { vibrate } from "../ui";
import { Icon } from "../Icon";
import { useSwipe } from "@/lib/useSwipe";
import { Bean, FACES, isFace, type Face } from "./Bean";
import { DayFlower } from "./Garden";
import { GameArt } from "./games/art";
import { gameView } from "./games/view";
import { markRead } from "./news";
import { Over, Pan, Photo, PickPhoto } from "./parts";
import { cakeOf } from "@/lib/duo/cake";
import { jobName } from "@/lib/duo/jobs";
import { useJobs } from "./useJobs";
import { CakeArt } from "./cake/art";
import { Letter } from "./night/art";
import { goalText } from "./goals";
import { lookAt } from "./pea/stage";
import { useUs, type Us } from "./useUs";
import { RecordBar, useRecorder, VoiceBody } from "./Voice";

const KIND_NAMES = { "kind.agreed": 1, "kind.game": 1, "kind.plates": 1, "kind.kebab": 1 } as const;
const QUICK: Face[] = ["love", "laugh", "kiss", "wink", "shock"];
const localDay = (iso: string) => toDay(new Date(Date.parse(iso) - new Date(iso).getTimezoneOffset() * 60_000));

export function Chat() {
  const us = useUs();
  const { s, w, wt, theirRole, name, today } = us;
  const [text, setText] = useDraft("chat");
  const [replyTo, setReplyTo] = useDraft("chat-reply");
  const reply = s.posts.find((p) => p.id === replyTo) ?? null;
  const setReply = (p: Post | null) => setReplyTo(p?.id ?? "");
  const [menu, setMenu] = useState<Post | null>(null);
  const [stickers, setStickers] = useState(false);
  const [zoom, setZoom] = useState<Post | null>(null);
  const [typing, setTyping] = useState(false);
  const [more, setMore] = useState(true);
  const end = useRef<HTMLDivElement>(null);
  const near = useRef(true);
  const typed = useRef(0);
  const box = useRef<HTMLTextAreaElement>(null);
  const last = s.posts[s.posts.length - 1];

  useEffect(() => {
    setPlace("chat");
    return () => setPlace(null);
  }, []);
  useEffect(() => {
    const fn = () => { near.current = window.innerHeight + window.scrollY > document.documentElement.scrollHeight - 220; };
    window.addEventListener("scroll", fn, { passive: true });
    return () => window.removeEventListener("scroll", fn);
  }, []);
  // Arriving from another page, the browser goes to the top once the page is in. Stay at the end until it's settled.
  useEffect(() => {
    const t0 = performance.now();
    let id = requestAnimationFrame(function step() {
      near.current = true;
      end.current?.scrollIntoView({ block: "end", behavior: "instant" });
      if (performance.now() - t0 < 500) id = requestAnimationFrame(step);
    });
    const stop = () => cancelAnimationFrame(id);
    window.addEventListener("touchmove", stop, { passive: true, once: true });
    window.addEventListener("wheel", stop, { passive: true, once: true });
    return () => {
      stop();
      window.removeEventListener("touchmove", stop);
      window.removeEventListener("wheel", stop);
    };
  }, []);
  // The keyboard: the newest message stays above it, and once it's put away the tabs come back.
  useEffect(() => {
    const view = window.visualViewport;
    if (!typing || !view) return;
    let low = view.height;
    const fn = () => {
      low = Math.min(low, view.height);
      if (view.height > low + 120) (document.activeElement as HTMLElement | null)?.blur?.();
      else if (near.current) end.current?.scrollIntoView({ block: "end", behavior: "instant" });
    };
    view.addEventListener("resize", fn);
    return () => view.removeEventListener("resize", fn);
  }, [typing]);
  // New messages keep the end in view, unless you've scrolled up to read.
  useLayoutEffect(() => {
    if (near.current || last?.author === s.me) end.current?.scrollIntoView({ block: "end" });
    if (last && document.visibilityState === "visible") markRead(last.created_at);
  }, [last?.id, last?.created_at, last?.author, s.me, last, s.here.typing]);

  // The one at the top answers what comes in while the chat is open.
  const [opened] = useState(() => Date.now());
  const heard = last && Date.parse(last.created_at) > opened - 1500 ? last.id : undefined;
  const heardFrom = last?.author;
  useEffect(() => { if (heard && heardFrom !== s.me) vibrate("tick"); }, [heard, heardFrom, s.me]);

  const send = () => {
    const body = text.trim();
    if (!body) return;
    vibrate("confirm");
    void post({ kind: "text", body, reply: reply?.id });
    setText("");
    setReply(null);
    near.current = true;
  };
  const rec = useRecorder(us, (t) => {
    near.current = true;
    void post({ kind: "voice", photo: t.blob, meta: { secs: t.secs, bars: t.bars }, reply: reply?.id });
    setReply(null);
  });
  const playing = useVoice();
  const speaks = playing.on && s.posts.some((p) => p.id === playing.id && p.author !== s.me);
  // One after another when they were sent one after another.
  const posts = useRef(s.posts);
  useEffect(() => { posts.current = s.posts; }, [s.posts]);
  useEffect(() => {
    whenEnded((id) => {
      const i = posts.current.findIndex((p) => p.id === id), a = posts.current[i], b = posts.current[i + 1];
      if (b?.kind === "voice" && !b.gone_at && b.author === a.author && b.author !== s.me) void playVoice(b.id, b.photo);
    });
    return () => { whenEnded(null); stopVoice(); };
  }, [s.me]);
  // The faces I send most stand ready under my thumb; the usual ones fill up the rest.
  const sent = s.posts.filter((p) => p.kind === "sticker" && p.author === s.me && isFace(p.meta.face)).map((p) => p.meta.face as Face);
  const often = [...new Set(sent)].sort((a, b) => sent.filter((f) => f === b).length - sent.filter((f) => f === a).length);
  const quick = [...new Set([...often.slice(0, 3), ...QUICK])].slice(0, 5);
  const status = s.here.typing ? wt("chat.typing") : s.here.on ? w("chat.here") : us.them ? w("chat.seen", { when: when(us, us.them.seen_at) }) : "";

  return (
    <div className={`u u-chat ${typing ? "u-kb" : ""}`}>
      <header className={`u-chat-head ${theirRole === "bride" ? "u-sun" : "u-blue"}`}>
        <Bean role={theirRole} face={s.here.typing ? "look" : s.here.on ? "happy" : "calm"} size={64} bust touch talking={s.here.typing || speaks} act={heard ? { key: heard, do: heardFrom === s.me ? "nod" : "hop" } : undefined} />
        <div className="u-grow"><h1 className="u-h">{name}</h1><p className="u-quiet" style={{ fontSize: "calc(0.9375rem * var(--zb))", fontWeight: 600, minHeight: "1.35em" }}>{status}</p></div>
      </header>

      <div className="u-feed" aria-live="polite">
        {s.posts.length >= 80 && more && <button className="u-btn u-btn-soft u-btn-sm" style={{ alignSelf: "center" }} onClick={() => void loadOlder().then(setMore)}>{w("chat.older")}</button>}
        {!s.posts.length && (
          <div style={{ margin: "auto", display: "grid", justifyItems: "center", gap: 14, paddingBlock: 48 }}><Bean role={theirRole} face="look" size={132} touch act={{ key: 1, do: "wave" }} /><p className="u-h2">{w("chat.empty")}</p></div>
        )}
        {s.posts.map((p, i) => {
          const before = s.posts[i - 1];
          const day = localDay(p.created_at);
          const newDay = !before || localDay(before.created_at) !== day;
          return (
            <Line key={p.id} us={us} p={p} turn={!before || before.author !== p.author || newDay} onMenu={() => { vibrate("confirm"); setMenu(p); }} onReply={() => { setReply(p); box.current?.focus({ preventScroll: true }); }} onZoom={() => setZoom(p)}
              bloom={(!s.posts[i + 1] || localDay(s.posts[i + 1].created_at) !== day) ? s.blooms.find((b) => b.day === day) : undefined}
              day={newDay ? (day === today ? w("me.today") : formatDay(day, { weekday: "long", day: "numeric", month: "long" })) : null} />
          );
        })}
        {s.here.typing && <div className="u-msg u-turn u-pop"><Bean role={theirRole} face="look" size={48} bust talking /></div>}
        <div ref={end} style={{ scrollMarginBottom: typing || text ? "11rem" : "15rem" }} />
      </div>

      <div className="c-foot">
      {!typing && !text && !rec.busy && !reply && (
        <div className="c-quick">
          {quick.map((f) => <button key={f} aria-label={f} onClick={() => { vibrate("tap"); near.current = true; void post({ kind: "sticker", meta: { face: f } }); }}><Bean role={us.myRole} face={f} size={56} bust /></button>)}
        </div>
      )}
      <div className="u-compose">
        {rec.busy ? <RecordBar us={us} rec={rec} /> : (
        <div className="u-grow u-write">
          {reply && (
            <div key={reply.id} className="u-note u-mist c-reply"><Icon name="reply" className="size-5" /><span className="u-grow" style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{gist(us, reply)}</span><button aria-label={w("cancel")} onClick={() => setReply(null)}><Icon name="close" className="size-5" /></button></div>
          )}
          <textarea
            ref={box} className="u-field" rows={1} maxLength={2000} value={text} placeholder={w("chat.write")} aria-label={w("chat.write")} dir={text ? "auto" : undefined}
            onFocus={() => setTyping(true)} onBlur={() => setTyping(false)}
            onChange={(e) => {
              setText(e.target.value);
              if (Date.now() - typed.current > 2000) { typed.current = Date.now(); sendLive("typing"); }
            }}
          />
          {!text && <PickPhoto className="u-in u-in-2" label={w("chat.camera")} onPick={(photo) => { near.current = true; void post({ kind: "photo", photo, reply: reply?.id }); setReply(null); }}><Icon name="camera" className="size-6" /></PickPhoto>}
          {!text && <button className="u-in" aria-label={w("chat.stickers")} onClick={() => setStickers(true)}><Icon name="smile" className="size-6" /></button>}
        </div>
        )}
        {text.trim() && !rec.busy
          ? <button key="send" className="u-round u-go c-send" aria-label={w("send")} onPointerDown={(e) => e.preventDefault()} onClick={send}><Icon name="send" className="size-6" /></button>
          : <button key="mic" data-firm className="u-round u-go v-mic" data-on={rec.phase} aria-label={w(rec.phase === "open" || rec.phase === "ready" ? "send" : "voice.rec")} style={rec.slide ? { translate: `${rec.slide * (us.dir === "rtl" ? 1 : -1)}px 0` } : undefined} {...rec.button}><Icon name={rec.phase === "open" || rec.phase === "ready" ? "send" : "mic"} className="size-7" /></button>}
      </div>

      </div>

      {stickers && (
        <Pan title={w("chat.stickers")} onClose={() => setStickers(false)}>
          <div className="u-stickers">
            {FACES.map((f) => <button key={f} aria-label={f} onClick={() => { near.current = true; void post({ kind: "sticker", meta: { face: f } }); setStickers(false); }}><Bean role={us.myRole} face={f} size={76} bust /></button>)}
          </div>
        </Pan>
      )}
      {menu && (
        <Pan onClose={() => setMenu(null)}>
          <div className="u-stickers" style={{ marginBottom: 14 }}>
            {FACES.slice(0, 8).map((f) => (
              <button key={f} aria-label={f} onClick={() => {
                const now = s.reacts.find((r) => r.post_id === menu.id && r.user_id === s.me)?.face;
                const mine = s.reacts.filter((r) => !(r.post_id === menu.id && r.user_id === s.me));
                void later("react", { p_post: menu.id, p_face: now === f ? null : f }, ["reacts"], { reacts: now === f ? mine : [{ post_id: menu.id, user_id: s.me ?? "", face: f }, ...mine] });
                setMenu(null);
              }}><Bean role={us.myRole} face={f} size={64} bust /></button>
            ))}
          </div>
          <div className="u-stack" style={{ gap: 10 }}>
            <button className="u-btn u-btn-soft" onClick={() => { setReply(menu); setMenu(null); }}>{w("chat.reply")}</button>
            {menu.author === s.me && <button className="u-btn u-btn-soft" style={{ color: "var(--u-coral)" }} onClick={() => { void later("unsend", { p_id: menu.id }, ["posts"], { posts: s.posts.map((p) => (p.id === menu.id ? { ...p, gone_at: new Date().toISOString() } : p)) }); setMenu(null); }}>{w("chat.unsend")}</button>}
          </div>
        </Pan>
      )}
      {zoom && <Over title={zoom.author === s.me ? w("you") : name} onClose={() => setZoom(null)}><div style={{ flex: 1, display: "grid", placeItems: "center", padding: "0 0.75rem 3rem" }}><Photo path={zoom.photo} className="u-zoom" /></div></Over>}
    </div>
  );
}

function when(us: Us, iso: string): string {
  const day = localDay(iso);
  const time = new Date(iso).toLocaleTimeString(us.lang === "ar" ? "ar-IQ-u-nu-latn" : "en-GB", { hour: "2-digit", minute: "2-digit" });
  return day === us.today ? time : formatDay(day, { day: "numeric", month: "short" });
}

function gist(us: Us, p: Post): string {
  if (p.gone_at) return us.w("chat.gone");
  return p.body ?? (p.kind === "photo" ? us.w("chat.photo") : p.kind === "sticker" ? us.w("chat.stickers") : p.kind === "voice" ? us.w("voice") : "");
}

function Line({ us, p, turn, day, bloom, onMenu, onZoom, onReply }: { us: Us; p: Post; turn: boolean; day: string | null; /** The flower this day grew, under its last message. */ bloom?: Bloom; onMenu: () => void; onZoom: () => void; onReply: () => void }) {
  const { s, w } = us;
  const mine = p.author === s.me;
  const role = s.members.find((m) => m.user_id === p.author)?.role ?? us.theirRole;
  const react = s.reacts.filter((r) => r.post_id === p.id);
  const quoted = p.reply_to ? s.posts.find((x) => x.id === p.reply_to) : undefined;
  // Only what arrives while you watch makes an entrance; what was already there just stands there.
  const [born] = useState(() => Date.now() - Date.parse(p.created_at) < 5000);
  const row = useRef<HTMLDivElement>(null);
  useEffect(() => { if (born) lookAt(row.current, 1.6); }, [born]);
  const hold = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const held = useRef(false);
  const event = ["reveal", "duel", "goal", "game"].includes(p.kind);
  useSwipe(row, event || p.gone_at ? null : onReply, () => { clearTimeout(hold.current); held.current = true; });
  const press = {
    onPointerDown: () => { held.current = false; hold.current = setTimeout(() => { held.current = true; onMenu(); }, 380); },
    onPointerUp: () => clearTimeout(hold.current),
    onPointerLeave: () => clearTimeout(hold.current),
    onPointerCancel: () => clearTimeout(hold.current),
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  };
  const body = () => {
    if (p.gone_at) return <div className="u-bub u-bub-gone">{w("chat.gone")}</div>;
    if (p.kind === "photo") return <button className="u-pic" {...press} onClick={() => !held.current && onZoom()} aria-label={w("chat.photo")}><Photo path={p.photo} /></button>;
    if (p.kind === "voice") return (
      <div className={`u-bub u-bub-${role}`} {...press}>
        {quoted && <span className="u-quote" dir="auto">{gist(us, quoted)}</span>}
        <VoiceBody us={us} p={p} held={() => held.current} />
      </div>
    );
    if (p.kind === "sticker" && isFace(p.meta.face)) return <button {...press} onClick={() => !held.current && onMenu()} aria-label={String(p.meta.face)}><Bean role={role} face={p.meta.face} size={112} bust className={born ? "" : "u-pop"} /></button>;
    return (
      <button className={`u-bub u-bub-${role}`} dir="auto" {...press} onClick={() => !held.current && onMenu()}>
        {quoted && <span className="u-quote" dir="auto">{gist(us, quoted)}</span>}
        {!!p.meta.night && <span className="u-quote nt-quote"><Letter role={role} size={26} />{w("night.from")}</span>}
        {(p.kind === "todo" || p.kind === "workout") && <span className="u-quote" style={{ fontWeight: 700 }}>{w(p.kind === "todo" ? "post.todo" : "post.workout")}</span>}
        {p.body}
      </button>
    );
  };
  return (
    <>
      {day && <p className="u-day">{day}</p>}
      {event ? <Event us={us} p={p} /> : (
        <div ref={row} className={`u-msg ${p.kind === "sticker" ? "u-live" : ""} ${born ? "u-born" : ""} ${mine ? "u-msg-me" : ""} ${turn ? "u-turn" : ""} ${p.waiting ? "u-wait" : ""}`}>
          <span className="c-swipe" aria-hidden><Icon name="reply" className="size-5" /></span>
          {body()}
          {react.length > 0 && !p.gone_at && (
            <span style={{ display: "flex", alignSelf: mine ? "flex-start" : "flex-end" }}>
              {react.map((r) => isFace(r.face) && <span key={r.user_id} className="u-react u-pop u-live"><Bean role={s.members.find((m) => m.user_id === r.user_id)?.role ?? role} face={r.face} size={34} bust /></span>)}
            </span>
          )}
          {p.waiting && !s.online && <span className="u-quiet" style={{ fontSize: "calc(0.875rem * var(--zb))" }}>{w("chat.waiting")}</span>}
        </div>
      )}
      {bloom && <button className="c-bloom" onClick={() => show({ k: "day", day: bloom.day })}><DayFlower day={bloom.day} kind={bloom.kind} size={40} />{bloom.kind && `kind.${bloom.kind}` in KIND_NAMES ? w(`kind.${bloom.kind}` as keyof typeof KIND_NAMES) : w("flower.new")}</button>}
    </>
  );
}

/** Something the two did together: plates that opened, a duel, a goal, a game. */
function Event({ us, p }: { us: Us; p: Post }) {
  const { s, w, wt } = us;
  const m = p.meta as Record<string, string>;
  const winner = (id: string | null | undefined) => s.members.find((x) => x.user_id === id);
  const said = (id: string, key: "post.duel.won" | "post.game.won") => (id === s.me ? w("play.won") : wt(key));
  if (p.kind === "reveal") {
    const parts = s.parts.filter((x) => x.reveal_id === m.reveal);
    const [a, b] = [parts.find((x) => x.user_id !== s.me), parts.find((x) => x.user_id === s.me)];
    if (m.kind === "question") {
      const q = questionFor(s.couple?.id ?? "", m.day);
      const said1 = (body: string | null | undefined, role: Role) => {
        const who = q.kind === "who" ? s.members.find((x) => String(x.seat) === body) : undefined;
        return body ? <span data-role={role} dir="auto">{who ? <Bean role={who.role} size={52} bust /> : body.length > 60 ? `${body.slice(0, 58).trimEnd()}…` : body}</span> : null;
      };
      return <button className="c-asked u-coral" onClick={() => show({ k: "question", day: m.day })}><b>{questionText(q, us.lang)}</b>{said1(a?.body, us.theirRole)}{said1(b?.body, us.myRole)}</button>;
    }
    return (
      <button className="c-plates" onClick={() => show({ k: "plate", day: m.day, slot: m.slot as MealSlot })}>
        <Photo path={a?.photo} /><Photo path={b?.photo} />
        <b>{w(`slot.${m.slot as MealSlot}`)}</b>
      </button>
    );
  }
  if (p.kind === "duel") {
    const d = s.duels.find((x) => x.id === m.duel);
    const win = winner(d?.winner);
    return <button className="u-event u-skybg" onClick={() => show({ k: "duel" })}>{win ? <Bean role={win.role} face="laugh" size={48} bust /> : <GameArt kind="tug" size={44} />}<span className="u-grow">{m.state === "on" ? w("post.duel.on") : win ? said(win.user_id, "post.duel.won") : w("post.duel.level")}</span></button>;
  }
  if (p.kind === "goal") {
    const g = s.goals.find((x) => x.id === m.goal);
    return <button className="u-event u-mist" onClick={() => show({ k: "goal" })}><Bean role="bride" face="love" size={44} bust /><Bean role="groom" face="love" size={44} bust /><span className="u-grow">{w("post.goal")}{g ? `: ${goalText(us, g.title)}` : ""}</span></button>;
  }
  if (m.kind === "cake") return <CakeEvent us={us} p={p} />;
  const g = s.games.find((x) => x.id === m.game);
  const win = winner(g?.winner);
  const kind = g?.kind ?? (m.kind === "know" ? "know" : "four");
  const both = g && (kind === "draw" || kind === "meld") && gameView(s, g).together;
  return <Link className="u-event u-blue" href={`/play?g=${kind}`} style={{ color: "inherit", textDecoration: "none" }}><GameArt kind={kind} size={44} /><span className="u-grow">{w(`game.${kind}`)}<span className="u-quiet" style={{ display: "block", fontWeight: 600 }}>{win ? said(win.user_id, "post.game.won") : both ? w("post.game.both") : w("post.game.level")}</span></span></Link>;
}

/** A cake decided whose job it is. Who won is who posted it; a level cake has nobody. */
function CakeEvent({ us, p }: { us: Us; p: Post }) {
  const { s, w, lang } = us;
  const id = String(p.meta.job), j = useJobs()?.all.find((x) => x.id === id);
  return (
    <button className="u-event u-coral" onClick={() => show(cakeOf(s.cakes, id)?.done_at ? { k: "cake", job: id } : { k: "jobs" })}>
      <CakeArt size={44} /><span className="u-grow"><bdi>{j ? jobName(j, lang) : w("cake")}</bdi><span className="u-quiet" style={{ display: "block", fontWeight: 600 }}>{!p.author ? w("cake.level") : p.author === s.me ? w("cake.won") : w("cake.lost")}</span></span>
    </button>
  );
}
