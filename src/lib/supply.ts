import type { Day } from "./dates";

/** How many servings were in the tub on the day it was counted. */
export interface Stock {
  count: number;
  since: Day;
}

/** Servings left: the count, less each day it was taken from that day on. */
export function servingsLeft(stock: Stock, taken: ReadonlySet<Day> | undefined): number {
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
