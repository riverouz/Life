import { addDays, dayRange, monthEnd, weekday, type Day } from "./dates";
import { stateOf, type DayState } from "./habitMonth";
import type { Schedule } from "./schedule";

/** One day in the calendar of a single habit. `from` and `to`: the day before and after it in the same row were kept too, so the run reads as one band. */
export type Mark = { day: Day; is: DayState; from: boolean; to: boolean };
/** Weeks begin on Saturday here. */
export const lead = (month: Day): number => (weekday(month) + 1) % 7;

export function marksOf(month: Day, s: Schedule, done: ReadonlySet<Day>, today: Day, away: (d: Day) => boolean): Mark[] {
  const days = dayRange(month, monthEnd(month)), first = lead(month), on = (d: Day) => d <= today && done.has(d);
  return days.map((day, i) => {
    const col = (i + first) % 7, here = on(day);
    return { day, is: stateOf(day, s, done, today, away), from: here && col > 0 && i > 0 && on(addDays(day, -1)), to: here && col < 6 && i < days.length - 1 && on(addDays(day, 1)) };
  });
}
/** How much of a month was kept, out of the days that asked for it, and the longest run inside it. A day that didn't ask doesn't end one. */
export function sumOf(marks: readonly Pick<Mark, "is">[]): { kept: number; due: number; run: number } {
  let kept = 0, due = 0, run = 0, now = 0;
  for (const { is } of marks) {
    if (is === "done") { kept++; due++; now++; run = Math.max(run, now); }
    else if (is === "missed") { due++; now = 0; }
  }
  return { kept, due, run };
}
/** The same for all habits at once: `v` is each day's share, 0 to 1, null where nothing was asked. */
export function shareOf(v: readonly (number | null)[]): { avg: number | null; full: number; run: number } {
  const got = v.filter((x): x is number => x !== null);
  let run = 0, now = 0;
  for (const x of v) { if (x === null) continue; now = x >= 1 ? now + 1 : 0; run = Math.max(run, now); }
  return { avg: got.length ? got.reduce((a, b) => a + b, 0) / got.length : null, full: got.filter((x) => x >= 1).length, run };
}
