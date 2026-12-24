import { addDays, dayRange, weekday, type Day } from "./dates";
import { isDue, type Schedule } from "./schedule";

export type DayState = "done" | "missed" | "off" | "open" | "ahead" | "before";
/** What one day was for one habit. A day done outside its schedule still counts as done. */
export function stateOf(day: Day, s: Schedule, done: ReadonlySet<Day>, today: Day, away: (d: Day) => boolean): DayState {
  if (day > today) return "ahead";
  if (done.has(day)) return "done";
  if (day < s.startDay) return "before";
  if (away(day) || !isDue(s, day)) return "off";
  return day === today ? "open" : "missed";
}
/**
 * Where a habit really began. Days ticked before it was added pull its start back for as long as nothing is
 * missing in between, so yesterday counts at once while one tick from March doesn't bring months of misses.
 */
export function trueStart(s: Schedule, done: ReadonlySet<Day>, away: (d: Day) => boolean): Day {
  if (s.frequency === "interval" && s.everyN > 1) return s.startDay; // its rhythm hangs on that day
  let start = s.startDay;
  for (let d = addDays(start, -1), i = 0; i < 400; i++, d = addDays(d, -1)) {
    if (done.has(d)) start = d;
    else if (!away(d) && isDue({ ...s, startDay: d }, d)) break;
  }
  return start;
}
/** The days of a month, with empty places in front so that every weekday keeps its column. Weeks start on `first`. */
export function monthCells(month: string, first: number): (Day | null)[] {
  const start = `${month}-01`;
  const [y, m] = month.split("-").map(Number);
  const last = `${month}-${String(new Date(Date.UTC(y, m, 0)).getUTCDate()).padStart(2, "0")}`;
  return [...Array.from({ length: (weekday(start) - first + 7) % 7 }, () => null), ...dayRange(start, last)];
}
export function moveMonth(month: string, by: number): string {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + by, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}
/** How often each weekday was kept over the last twelve weeks, null for days it never falls on. Today counts once done. */
export function byWeekday(s: Schedule, done: ReadonlySet<Day>, today: Day, away: (d: Day) => boolean): (number | null)[] {
  const hit = Array<number>(7).fill(0), all = Array<number>(7).fill(0);
  for (let i = 0; i < 84; i++) {
    const d = addDays(today, -i), st = stateOf(d, s, done, today, away);
    if (st !== "done" && st !== "missed") continue;
    all[weekday(d)]++;
    if (st === "done") hit[weekday(d)]++;
  }
  return all.map((n, i) => (n ? hit[i] / n : null));
}
