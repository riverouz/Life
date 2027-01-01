import { addDays, type Day } from "./dates";
import { isDue, type Schedule } from "./schedule";

/** How many servings were in the tub on the day it was counted. */
export interface Stock {
  count: number;
  since: Day;
}

/** Servings left: the count, less each day it was taken from that day on. */
export function servingsLeft(stock: Stock, taken: ReadonlySet<Day> | undefined): number {
  if (!Number.isFinite(stock.count) || stock.count <= 0) return 0;
  let used = 0;
  for (const d of taken ?? []) if (d >= stock.since) used++;
  return Math.max(0, stock.count - used);
}

/** A week or less: time to reorder, so the streak doesn't stop in the last weeks. */
export const LOW = 7;

export function readStock(data: Record<string, unknown> | undefined): Stock | null {
  const count = Number(data?.count);
  const since = String(data?.since ?? "");
  if (!Number.isFinite(count) || count <= 0 || !/^\d{4}-\d{2}-\d{2}$/.test(since)) return null;
  return { count: Math.round(count), since };
}

/** The last day there is still one for, going by its own days. Null when none are left or it reaches past a year. */
export function lastsUntil(left: number, plan: Schedule, taken: ReadonlySet<Day> | undefined, today: Day): Day | null {
  if (!Number.isFinite(left) || left <= 0) return null;
  let n = Math.floor(left), last: Day | null = null;
  for (let i = taken?.has(today) ? 1 : 0; i < 366 && n > 0; i++) { const d = addDays(today, i); if (isDue(plan, d)) { n--; last = d; } }
  return n > 0 ? null : last;
}
