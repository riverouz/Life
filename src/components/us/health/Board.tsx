"use client";
import { useEffect, useRef, type CSSProperties } from "react";
import { addDays } from "@/lib/dates";
import type { Habit } from "@/lib/db";
import { sharedNow } from "@/lib/duo/habits";
import { show } from "@/lib/duo/overlay";
import { holdStill } from "@/lib/feel";
import { stateOf } from "@/lib/habitMonth";
import { displayName } from "@/lib/i18n";
import { scheduleOf } from "@/lib/schedule";
import { dayIsAway } from "@/lib/streaks";
import { Icon } from "../../Icon";
import { vibrate } from "../../ui";
import type { Us } from "../useUs";
import { statsOf, type MyDay } from "./data";
import { useTick } from "./useTick";

/** Three to a row, and never one alone on a row of its own: then the first and the last row hold two. */
export const rowOf = (i: number, n: number): 1 | 2 | 3 => (n === 1 ? 1 : (n % 3 === 1 && i < 2) || (n % 3 !== 0 && i >= n - 2) ? 2 : 3);

/** Today's habits as round buttons that fill when they're ticked, each inside a ring of its own last seven days. Nothing changes its place. */
export function Board({ us, day }: { us: Us; day: MyDay }) {
  const { w, lang, today } = us;
  const tick = useTick(us, day);
  // A shared one has a card of its own right below.
  const two = new Set(sharedNow(us.s).map((h) => h.id)), mine = day.due.filter((h) => !two.has(h.id));
  const doneCount = mine.filter(day.isDone).length;
  const all = mine.length > 1 && doneCount === mine.length;
  const grid = useRef<HTMLDivElement>(null), was = useRef(all);
  // The last one ticked sends a wave through all of them, once.
  useEffect(() => {
    if (all && !was.current && !holdStill()) {
      for (const [i, el] of [...(grid.current?.querySelectorAll(".lk-disc") ?? [])].entries()) {
        if (typeof el.animate === "function") el.animate([{ transform: "none" }, { transform: "translateY(-0.75rem) scale(1.06)" }, { transform: "none" }], { duration: 420, delay: 260 + i * 60, easing: "cubic-bezier(0.3, 0, 0.3, 1)" });
      }
    }
    was.current = all;
  }, [all]);
  const away = (d: string) => dayIsAway(d, day.settings.awayFrom, day.settings.awayUntil);
  return (
    <section className="v-sec">
      <header><h2 className="u-h">{w("me.habits")}{mine.length > 0 && <small className="u-num u-quiet" dir="ltr"> {doneCount}/{mine.length}</small>}</h2><button type="button" data-paper className="u-chip" onClick={() => { vibrate("tap"); show({ k: "habits" }); }}>{w("hd.all")}<Icon name="chevronRight" className="size-5" /></button></header>
      <div className="lk-habs" ref={grid} >
        {mine.map((h, i) => {
          const on = day.isDone(h), { current: n, spares } = statsOf(h, day.days(h), today, day.settings), s = scheduleOf(h), done = day.days(h);
          return (
            <button key={h.id} type="button" data-paper className="lk-hab" data-of={rowOf(i, mine.length)} role="checkbox" aria-checked={on} aria-label={displayName(h.name, lang)} onClick={(e) => void tick(h, e.currentTarget.querySelector(".lk-disc"))}>
              <span className="lk-disc" aria-hidden>
                <svg viewBox="0 0 92 92">{Array.from({ length: 7 }, (_, k) => <circle key={k} cx={46} cy={46} r={42} pathLength={70} data-is={stateOf(addDays(today, k - 6), s, done, today, away)} data-spare={spares.has(addDays(today, k - 6)) || undefined} transform={`rotate(${-90 + (k + 0.5) * (360 / 7) - 17} 46 46)`} />)}</svg>
                <i>{h.emoji}</i>
                {on && <span className="lk-yes"><Icon name="check" className="size-5" draw /></span>}
              </span>
              <b dir="auto">{displayName(h.name, lang)}</b>
              <small className="u-num">{n > 1 ? `🔥 ${n}` : !on && s.remindAt ? <span dir="ltr">{s.remindAt}</span> : null}</small>
            </button>
          );
        })}
        {!mine.length && <button type="button" data-paper className="lk-hab" data-of={1} onClick={() => { vibrate("tap"); show({ k: "habits", id: "new" }); }}><span className="lk-disc" style={{ "--p-mine": "transparent" } as CSSProperties}><i><Icon name="plus" className="size-9" /></i></span><b>{w("hab.add")}</b></button>}
      </div>
    </section>
  );
}
