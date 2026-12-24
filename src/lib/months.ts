import { addDays, daysBetween, type Day } from "./dates";
import { weekStartOf } from "./insights";

export type MonthOf = { key: string; first: Day; last: Day; lead: number };
/** The months from the first day that holds something to today, newest first. `lead` is how many cells stand empty before the 1st. */
export function monthsBack(from: Day, today: Day): MonthOf[] {
  const out: MonthOf[] = [];
  for (let first = `${today.slice(0, 7)}-01`; first.slice(0, 7) >= from.slice(0, 7); first = `${addDays(first, -1).slice(0, 7)}-01`) {
    const next = `${addDays(first, 32).slice(0, 7)}-01`, end = addDays(next, -1);
    out.push({ key: first.slice(0, 7), first, last: end < today ? end : today, lead: daysBetween(weekStartOf(first), first) });
  }
  return out;
}
