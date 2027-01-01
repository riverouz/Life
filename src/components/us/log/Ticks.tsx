"use client";
import type { Habit } from "@/lib/db";
import { halvesOf, sharedNow } from "@/lib/duo/habits";
import { displayName } from "@/lib/i18n";
import { vibrate } from "@/lib/haptics";
import { Icon } from "../../Icon";
import { Bean } from "../Bean";
import type { Us } from "../useUs";

/**
 * The day's habits two to a row, each one tap from done: the whole tile is the button and fills up when it's ticked.
 * What was done before the log opened lies together in one tile at the end.
 */
export function Ticks({ us, day, open, early, all, isDone, onTick, onEarly, onEdit }: {
  us: Us; day: string; open: Habit[]; early: Habit[]; all: Habit[]; isDone: (id: string) => boolean;
  onTick: (h: Habit, from: Element | null) => void; onEarly: () => void; onEdit: () => void;
}) {
  const { w, lang, myRole, theirRole } = us;
  const did = all.filter((h) => isDone(h.id)).length, whole = all.length > 0 && did === all.length, ratio = all.length > 0 ? Math.min(1, Math.max(0, did / all.length)) : 0;
  const two = sharedNow(us.s), seat = us.me?.seat ?? 0;
  return (
    <section id="log-habits" className="l-group">
      <header className="l-top">
        <h2 className="u-h2">{w("log.ticks")}</h2>
        <span className="l-of" data-all={whole || undefined}><b className="u-num" dir="ltr">{did}/{all.length}</b><i aria-hidden><s style={{ transform: `scaleX(${ratio})` }} /></i></span>
        <button type="button" data-paper className="u-round u-mist" aria-label={w("hab.edit")} onClick={onEdit}><Icon name="pen" className="size-5" /></button>
      </header>
      <div className="l-habs">
        {open.map((h) => {
          const on = isDone(h.id), theirs = two.some((x) => x.id === h.id) && halvesOf(us.s.halves, h.id, seat).theirs.has(day);
          return (
            <button key={h.id} type="button" data-paper className="l-hab" role="checkbox" aria-checked={on} onClick={(e) => onTick(h, e.currentTarget.querySelector("i"))}>
              <i aria-hidden>{h.emoji}{on && <span className="u-pop"><Icon name="check" className="size-4" draw /></span>}</i>
              <b dir="auto">{displayName(h.name, lang)}</b>
              {theirs && <Bean role={theirRole} face="laugh" size={34} bust />}
            </button>
          );
        })}
        {early.length > 0 && (
          <button type="button" data-paper className="l-hab l-early" aria-label={`${w("log.did")}: ${early.length}`} onClick={() => { vibrate("tap"); onEarly(); }}>
            {whole && !open.length ? <><b>{w("hab.alldone")}</b><Bean role={myRole} face="star" size={62} bust act={{ key: 1, do: ["cheer", "dance"] }} /></> : <><i aria-hidden><Icon name="check" className="size-6" /></i>{early.length === 1 ? <b dir="auto">{displayName(early[0].name, lang)}</b> : <span aria-hidden>{early.slice(0, 3).map((h) => <em key={h.id}>{h.emoji}</em>)}</span>}{early.length > 3 && <b className="u-num" dir="ltr">+{early.length - 3}</b>}</>}
          </button>
        )}
      </div>
    </section>
  );
}
