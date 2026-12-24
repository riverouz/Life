import { addDays, type Day } from "./dates";
import type { Entry } from "./db";

/**
 * Closing the day in one go: what is still open, how it was, and what comes first tomorrow. One entry an
 * evening (kind "evening"), so the reminder and the way in on Home stay quiet once it's done.
 */
export const EVENING_KIND = "evening";
export const eveningId = (day: Day) => `evening|${day}`;

/** From half past seven, and on past midnight until four, still about the day that was. */
export const EVENING_FROM = 19 * 60 + 30;
export const EVENING_TILL = 4 * 60;
/** The day an evening at this minute belongs to, or null while it isn't evening. */
export function eveningOf(today: Day, minute: number): Day | null {
  return minute >= EVENING_FROM ? today : minute < EVENING_TILL ? addDays(today, -1) : null;
}

export type EveningStep = "left" | "mood" | "tomorrow" | "end";
/** Only the pages that have something to ask. The last two are always there. */
export function eveningSteps(i: { open: number; waterShort: boolean; showMood: boolean; mood: number | null }): EveningStep[] {
  return [...(i.open > 0 || i.waterShort ? ["left" as const] : []), ...(i.showMood && i.mood == null ? ["mood" as const] : []), "tomorrow", "end"];
}

/** Evenings closed in a row, this one included. One that isn't closed yet doesn't break the row before it. */
export function eveningRun(rows: readonly Pick<Entry, "day" | "deleted">[], day: Day): number {
  const on = new Set(rows.flatMap((e) => (e.day && !e.deleted ? [e.day] : [])));
  let n = 0;
  for (let d = on.has(day) ? day : addDays(day, -1); on.has(d); d = addDays(d, -1)) n++;
  return n;
}
