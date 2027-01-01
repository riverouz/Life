"use client";
import { useEffect, useState, useSyncExternalStore } from "react";
import { formatDay, type Day } from "@/lib/dates";
import { chatJoined, reachBack, type AlbumDay } from "@/lib/duo/album";
import { rpc } from "@/lib/duo/client";
import { isSpecial, lookOf } from "@/lib/duo/garden";
import { later, peekDuo, refresh } from "@/lib/duo/store";
import type { Mark } from "@/lib/duo/types";
import { toast } from "@/lib/toast";
import { offerUndo } from "@/lib/undo";
import { vibrate } from "../ui";
import { Icon } from "../Icon";
import { Closer, Spread, useAlbum, type Look } from "./Album";
import { Bean } from "./Bean";
import { GrownFlower } from "./Garden";
import { Over, Pan } from "./parts";
import type { Us } from "./useUs";

const kindOf = (us: Us, day: Day) => us.s.blooms.find((b) => b.day === day)?.kind;
const markOf = (us: Us, day: Day, mine: boolean) => us.s.marks.find((m) => m.day === day && (m.seat === us.me?.seat) === mine);

/** Changes my own mark on a day: on the screen at once, on the server now or as soon as there's a signal. */
async function mark(us: Us, day: Day, patch: Partial<Pick<Mark, "line" | "heart">>, fn: "line" | "heart", args: Record<string, unknown>) {
  const seat = us.me?.seat;
  if (seat === undefined) return;
  const all = peekDuo().marks, now = all.find((m) => m.day === day && m.seat === seat) ?? { day, seat, line: null, heart: false };
  const next = { ...now, ...patch };
  await later(fn, { p_day: day, ...args }, ["marks"], { marks: [...all.filter((m) => m !== now), ...(next.line || next.heart ? [next] : [])] });
}

/** One heart for two: the left half is hers, the right half is his, and red once it's both. */
export function Heart({ us, day, size = 30, still }: { us: Us; day: Day; size?: number; still?: boolean }) {
  const mine = !!markOf(us, day, true)?.heart, theirs = !!markOf(us, day, false)?.heart;
  const on = { [us.myRole]: mine, [us.theirRole]: theirs } as Record<string, boolean>;
  const both = mine && theirs;
  const art = (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden className="a-heart" data-both={both || undefined}>
      <path d="M12 20.500C5 16 2.800 12.700 2.800 9A4.700 4.700 0 0 1 12 7.200Z" data-on={on.bride ? (both ? "both" : "bride") : undefined} />
      <path d="M12 20.500C19 16 21.200 12.700 21.200 9A4.700 4.700 0 0 0 12 7.200Z" data-on={on.groom ? (both ? "both" : "groom") : undefined} />
      <path d="M12 20.500C5 16 2.800 12.700 2.800 9A4.700 4.700 0 0 1 12 7.200 4.700 4.700 0 0 1 21.200 9C21.200 12.700 19 16 12 20.500Z" data-edge={both || undefined} />
    </svg>
  );
  if (still) return art;
  return (
    <button type="button" className="u-round a-heartbtn" aria-pressed={mine} aria-label={us.w("heart")} onClick={() => { vibrate(mine ? "off" : "on"); void mark(us, day, { heart: !mine }, "heart", { p_on: !mine }); }}>
      {art}
    </button>
  );
}

/** What each wrote under the day. Mine opens for a change; an empty one of mine is a quiet way in. */
export function Lines({ us, day, add }: { us: Us; day: Day; add?: boolean }) {
  const { w, myRole, theirRole } = us;
  const [open, setOpen] = useState(false);
  const mine = markOf(us, day, true)?.line, theirs = markOf(us, day, false)?.line;
  if (!mine && !theirs && !add) return null;
  return (
    <div className="a-lines">
      {theirs && <p className="a-line st-paper" data-paper><Bean role={theirRole} face="happy" size={46} bust /><span>{theirs}</span></p>}
      {mine && <button type="button" className="a-line st-paper" data-paper onClick={() => setOpen(true)}><Bean role={myRole} face="happy" size={46} bust /><span>{mine}</span></button>}
      {!mine && add && <button type="button" className="u-btn u-btn-soft" onClick={() => setOpen(true)}><Icon name="pen" className="size-5" />{w("line.add")}</button>}
      {open && <Write us={us} day={day} was={mine ?? ""} close={() => setOpen(false)} />}
    </div>
  );
}
function Write({ us, day, was, close }: { us: Us; day: Day; was: string; close: () => void }) {
  const { w } = us;
  const [text, setText] = useState(was);
  const line = text.trim();
  const keep = (to: string) => {
    if (to !== was) {
      vibrate(to ? "confirm" : "off");
      void mark(us, day, { line: to || null }, "line", { p_line: to || null });
      if (!to && was) {
        const prev = was;
        offerUndo(w("line.none"), () => mark(us, day, { line: prev }, "line", { p_line: prev }));
      }
    }
    close();
  };
  return (
    <Pan title={w("line.title")} onClose={close}>
      <div className="u-stack">
        <textarea
          className="u-field"
          dir="auto"
          autoFocus
          maxLength={140}
          rows={3}
          value={text}
          aria-label={w("line.title")}
          onChange={(e) => setText(e.target.value.replace(/\n/g, " "))}
          onKeyDown={(e) => {
            if ((e.metaKey || e.ctrlKey) && e.key === "Enter" && line) {
              e.preventDefault();
              keep(line);
            }
          }}
        />
        <small className="u-quiet u-num" dir="ltr" style={{ alignSelf: "flex-end" }}>{text.length}/140</small>
        <button type="button" className="u-btn" disabled={!line} onClick={() => keep(line)}>{w("save")}</button>
        {was && <button type="button" className="u-btn u-btn-soft" onClick={() => keep("")}>{w("line.none")}</button>}
      </div>
    </Pan>
  );
}

/** One day on its own: its flower between its neighbours, what the two made of it, and their lines. */
export function DayPage({ us, day: first, close }: { us: Us; day: Day; close: () => void }) {
  const { w, today, s, dir } = us;
  const days = useAlbum(us);
  const [day, setDay] = useState(first);
  const [look, setLook] = useState<Look | null>(null);
  useEffect(() => void reachBack(day), [day]);
  const d = days.find((x) => x.day === day);
  const known = [...new Set([...days.map((x) => x.day), ...s.blooms.map((b) => b.day), first])].sort();
  const at = known.indexOf(day);
  useEffect(() => {
    if (look || known.length < 2) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
      const el = e.target as HTMLElement | null;
      if (el?.closest("input, textarea, [contenteditable]")) return;
      const step = (e.key === "ArrowRight" ? 1 : -1) * (dir === "rtl" ? -1 : 1);
      const target = known[at + step];
      if (!target) return;
      e.preventDefault();
      vibrate("tick");
      setDay(target);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [look, known, at, dir]);
  const kind = kindOf(us, day);
  const side = (to: Day | undefined) => (
    <button className="a-side" disabled={!to} onClick={() => to && setDay(to)}>
      {to && <><GrownFlower day={to} kind={kindOf(us, to)} there={s.blooms.some((b) => b.day === to)} size={76} /><b aria-label={formatDay(to, { day: "numeric", month: "long" })}>{Number(to.slice(8))}</b></>}
    </button>
  );
  return (
    <>
      <Over title={day === today ? w("me.today") : formatDay(day, { weekday: "long" })} right={<Heart us={us} day={day} />} tone="u-skybg a-over" onClose={close}>
        <div className="a-three">
          {side(known[at - 1])}
          <span key={day} className="u-pop u-live"><GrownFlower day={day} kind={kind} there={s.blooms.some((b) => b.day === day)} size={172} /></span>
          {side(known[at + 1])}
        </div>
        <div className="a-days a-dayone">
          <div className="a-when"><h2 className="u-big">{formatDay(day, { day: "numeric", month: "long" })}</h2>{isSpecial(kind) && <b className={`a-kind a-kind-${lookOf(day, kind).kind}`}>{w(`kind.${kind}`)}</b>}</div>
          {d && <Spread us={us} d={d} open={setLook} />}
          <Lines us={us} day={day} add />
        </div>
      </Over>
      {look && <Closer us={us} look={look} close={() => setLook(null)} />}
    </>
  );
}

// ------------------------------------------------------------------ chat photos, once both agree
const LATER = "life-duo-pics-later";
const heard = new Set<() => void>();
const useLater = () => useSyncExternalStore((f) => (heard.add(f), () => void heard.delete(f)), () => {
  try { return localStorage.getItem(LATER) === "1"; } catch { return false; }
}, () => false);
const sayPics = (us: Us, on: boolean) => us.tryIt(async () => { await rpc("chat_photos", { p_on: on }); refresh(["chatYes"], 0); });

/** The one question about chat photos, until it's settled or put off. */
export function PicsAsk({ us }: { us: Us }) {
  const { s, w, wt, me, them, myRole, theirRole } = us;
  const later = useLater();
  const mine = !!me && s.chatYes.includes(me.seat), theirs = !!them && s.chatYes.includes(them.seat);
  const any = s.posts.some((p) => p.kind === "photo" && !p.gone_at);
  if ((mine && theirs) || mine || (later && !theirs) || (!any && !theirs)) return null;
  return (
    <section className="a-ask st-paper" data-paper>
      <span aria-hidden><Bean role={theirRole} face={theirs ? "love" : "look"} look={3} size={74} bust /><Bean role={myRole} face="look" look={-3} size={74} bust /></span>
      <h2 className="u-h2">{theirs ? wt("pics.theirs") : w("pics.ask")}</h2>
      <p>{theirs ? w("pics.ask") : w("pics.rule")}</p>
      <div>
        <button data-paper className="u-btn" onClick={() => void sayPics(us, true).then((ok) => ok && !theirs && toast("", w("pics.wait"), 3500))}>{w("yes")}</button>
        {!theirs && <button data-paper className="u-btn u-btn-soft" onClick={() => { try { localStorage.setItem(LATER, "1"); } catch {} heard.forEach((f) => f()); }}>{w("duel.no")}</button>}
      </div>
    </section>
  );
}
/** At the album's foot: my own yes or no, to change at any time. */
export function PicsRow({ us }: { us: Us }) {
  const { s, w, me } = us;
  const mine = !!me && s.chatYes.includes(me.seat);
  return (
    <button data-paper className="u-row a-picsrow" role="switch" aria-checked={mine} onClick={() => void sayPics(us, !mine)}>
      <span className="u-grow"><b>{w("pics")}</b>{mine && !chatJoined() ? <small>{w("pics.wait")}</small> : null}</span>
      <i className="u-switch" data-on={mine || undefined} aria-hidden />
    </button>
  );
}

/** How many of the album's days hold something for the book. */
export const worthABook = (days: readonly AlbumDay[]) => days.some((d) => d.meals.length || d.answer || d.drawings.length || d.photos.length || d.lines.length);
