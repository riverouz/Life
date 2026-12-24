import { addDays, weekday, type Day } from "./dates";
import type { Habit } from "./db";
import { isDue, scheduleOf } from "./schedule";

/**
 * A habit that is missed more often than kept is asking for too much, not proof of anything. This finds the one
 * that struggles most, and the three days of the week it already goes best on.
 */
export type Hard = { h: Habit; kept: number; due: number; /** Weekdays to keep it on, "0" being Sunday. Null when it has days of its own already. */ days: string | null };
export const LOOK_BACK = 28;
const SPREAD = [6, 1, 3, 0, 2, 4, 5];

export function hardest(i: { habits: readonly Habit[]; done: ReadonlyMap<string, ReadonlySet<Day>>; today: Day; away: (d: Day) => boolean; skip: (h: Habit) => boolean }): Hard | null {
  const all: (Hard & { rate: number })[] = [];
  for (const h of i.habits) {
    if (h.archived || h.kind !== "habit" || i.skip(h) || h.startDay > addDays(i.today, -14)) continue;
    const s = scheduleOf(h), mine = i.done.get(h.id) ?? new Set<Day>();
    const past = Array.from({ length: LOOK_BACK }, (_, k) => addDays(i.today, -k - 1)).filter((d) => mine.has(d) || (isDue(s, d) && !i.away(d)));
    const kept = past.filter((d) => mine.has(d)).length, due = past.length;
    if (due < 8 || kept / due >= 0.5) continue;
    // It may be on its way up already.
    const late = past.filter((d) => d >= addDays(i.today, -7));
    if (late.length >= 3 && late.filter((d) => mine.has(d)).length / late.length >= 0.6) continue;
    const by = Array<number>(7).fill(0);
    for (let k = 1; k <= 56; k++) { const d = addDays(i.today, -k); if (mine.has(d)) by[weekday(d)]++; }
    const best = [...SPREAD].sort((a, b) => by[b] - by[a] || SPREAD.indexOf(a) - SPREAD.indexOf(b)).slice(0, 3);
    all.push({ h, kept, due, rate: kept / due, days: s.frequency === "days" && s.days.length <= 3 ? null : best.sort().join("") });
  }
  const top = all.sort((a, b) => a.rate - b.rate || b.due - a.due)[0];
  if (!top) return null;
  const { rate: _, ...x } = top; // eslint-disable-line @typescript-eslint/no-unused-vars
  return x;
}
