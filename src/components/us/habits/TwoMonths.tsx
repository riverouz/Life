"use client";
import { useState } from "react";
import { formatDay, type Day } from "@/lib/dates";
import { halfOn, halvesOf, planOf } from "@/lib/duo/habits";
import type { SharedHabit } from "@/lib/duo/types";
import { monthCells, moveMonth } from "@/lib/habitMonth";
import { vibrate } from "@/lib/haptics";
import { isDue } from "@/lib/schedule";
import { Icon } from "../../Icon";
import { Bean } from "../Bean";
import type { Us } from "../useUs";

const WEEK = [6, 0, 1, 2, 3, 4, 5].map((n) => `2026-12-${13 + n}` as Day);
/** The same month twice, theirs beside mine. A day that both have is filled in on both sides; one alone is paler. */
export function TwoMonths({ us, h, editing, onEdit }: { us: Us; h: SharedHabit; /** The big month below, where past days are ticked. */ editing: boolean; onEdit: () => void }) {
  const { s, me, w, today, name, myRole, theirRole } = us, [month, setMonth] = useState(today.slice(0, 7));
  const two = halvesOf(s.halves, h.id, me?.seat ?? 0), plan = planOf(h), first = (h.yes_at ?? h.start).slice(0, 7), cells = monthCells(month, 6), days = cells.filter((d): d is Day => !!d);
  const whole = days.filter((d) => halfOn(two, d) === "both").length, go = (by: number) => { vibrate("tick"); setMonth(moveMonth(month, by)); };
  const half = (role: typeof myRole, mine: boolean) => {
    const set = mine ? two.mine : two.theirs, n = days.filter((d) => set.has(d)).length;
    return (
      <div className="dd-half" data-role={role}>
        <header><Bean role={role} face={n && n === whole ? "love" : n ? "happy" : "calm"} look={mine ? -3 : 3} size={48} bust /><span><b><bdi>{mine ? w("you") : name}</bdi></b><em className="u-num">{n}</em></span>{mine && <button className="dd-edit" aria-pressed={editing} aria-label={w("hab.edit")} onClick={onEdit}><Icon name="pen" className="size-4" /></button>}</header>
        <div key={month}>{WEEK.map((d) => <small key={d} aria-hidden>{formatDay(d, { weekday: "narrow" })}</small>)}{cells.map((d, i) => d ? <i key={d} data-on={set.has(d) || undefined} data-both={halfOn(two, d) === "both" || undefined} data-off={d > today || (!isDue(plan, d) && !set.has(d)) || undefined} data-today={d === today || undefined} /> : <span key={`x${i}`} />)}</div>
      </div>
    );
  };
  return (
    <section className="dd-months" aria-label={w("two.months")}>
      <header><button className="u-round" aria-label={w("hab.before")} disabled={month <= first} onClick={() => go(-1)}><Icon name="chevronLeft" className="size-6" /></button><h2 className="u-h2">{formatDay(`${month}-15`, { month: "long" })}</h2><button className="u-round" aria-label={w("hab.after")} disabled={month >= today.slice(0, 7)} onClick={() => go(1)}><Icon name="chevronRight" className="size-6" /></button></header>
      <div>{half(theirRole, false)}{half(myRole, true)}</div>
      <p><b className="u-num">{whole}</b> {w("tale.whole")}</p>
    </section>
  );
}
