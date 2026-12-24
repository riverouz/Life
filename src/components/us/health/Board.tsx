"use client";
import { useEffect, useState } from "react";
import type { Habit } from "@/lib/db";
import { sharedNow } from "@/lib/duo/habits";
import { show } from "@/lib/duo/overlay";
import { displayName } from "@/lib/i18n";
import { scheduleOf } from "@/lib/schedule";
import { Icon } from "../../Icon";
import { vibrate } from "../../ui";
import type { Us } from "../useUs";
import { statsOf, type MyDay } from "./data";
import { useTick } from "./useTick";

/** Today's habits as tiles that fill up when they're ticked. What was done before the page opened is small, at the end. */
export function Board({ us, day }: { us: Us; day: MyDay }) {
  const { w, lang, today } = us;
  const tick = useTick(us, day);
  // Read once as the page comes up, so nothing shrinks or moves under a finger.
  const [early, setEarly] = useState<{ day: string; ids: ReadonlySet<string> } | null>(null);
  const [grown, setGrown] = useState(false);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setEarly({ day: today, ids: new Set(day.due.filter(day.isDone).map((h) => h.id)) });
    setGrown(false);
    // Only when the page or the day opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [today]);
  const was = (h: Habit) => !grown && early?.day === today && early.ids.has(h.id) && day.isDone(h);
  // A shared one has a card of its own right below.
  const two = new Set(sharedNow(us.s).map((h) => h.id)), mine = day.due.filter((h) => !two.has(h.id));
  const big = mine.filter((h) => !was(h)), small = mine.filter(was);
  const run = (h: Habit) => statsOf(h, day.days(h), today, day.settings).current;
  return (
    <section className="v-sec">
      <header><h2 className="u-h">{w("me.habits")}</h2><button className="u-chip" onClick={() => { vibrate("tap"); show({ k: "habits" }); }}>{w("hd.all")}<Icon name="chevronRight" className="size-5" /></button></header>
      <div className="v-board">
        {big.map((h) => {
          const on = day.isDone(h), n = run(h), at = scheduleOf(h).remindAt;
          return (
            <button key={h.id} className="v-hab" role="checkbox" aria-checked={on} aria-label={displayName(h.name, lang)} onClick={(e) => void tick(h, e.currentTarget.querySelector("i"))}>
              <i aria-hidden>{h.emoji}</i>
              <span className="v-dot">{on && <Icon name="check" className="size-5" draw />}</span>
              <b dir="auto">{displayName(h.name, lang)}</b>
              <small className="u-num">{n > 1 ? `🔥 ${n}` : at ? <span dir="ltr">{at}</span> : " "}</small>
            </button>
          );
        })}
        {!mine.length && <button className="v-hab v-new" onClick={() => { vibrate("tap"); show({ k: "habits", id: "new" }); }}><i><Icon name="plus" className="size-8" /></i><b>{w("hab.add")}</b></button>}
      </div>
      {small.length > 0 && (
        <button className="v-did" aria-label={`${w("log.did")}: ${small.length}`} onClick={() => { vibrate("tap"); setGrown(true); }}>
          <span className="u-tick" data-on data-role={us.myRole}><Icon name="check" className="size-5" /></span>
          <span className="u-grow" aria-hidden>{small.slice(0, 7).map((h) => <i key={h.id}>{h.emoji}</i>)}</span>
          <b className="u-num">{small.length}</b>
        </button>
      )}
    </section>
  );
}
