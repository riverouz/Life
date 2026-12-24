import type { Day } from "./dates";

/**
 * How long a habit has been kept. One missed day in seven is forgiven: it isn't counted, and it doesn't end the
 * run either, as long as there was a run of three to save and the next due day is kept. Two misses in a row, or a
 * second one within the week, start over. So one bad day never costs a month.
 */
export const SAVES_FROM = 3;
export const SPARE_EVERY = 7;
export type Walk = {
  /** Kept days in the run that is still going. */
  current: number;
  best: number;
  /** Missed days a run got over. The last one may still be waiting for the day after it. */
  spares: Set<Day>;
  /** The day each length was reached, one entry per kept day. */
  reached: { day: Day; run: number }[];
};
/** `days`: every day that counts, oldest first, and whether it was kept. Leave out an open today, days off and days away. */
export function walk(days: Iterable<{ day: Day; on: boolean }>): Walk {
  let run = 0, best = 0, since = SPARE_EVERY, waiting: Day | null = null;
  const spares = new Set<Day>(), reached: Walk["reached"] = [];
  for (const { day, on } of days) {
    since++;
    if (on) {
      waiting = null;
      run++;
      best = Math.max(best, run);
      reached.push({ day, run });
    } else if (run >= SAVES_FROM && !waiting && since >= SPARE_EVERY) {
      waiting = day;
      spares.add(day);
      since = 0;
    } else {
      if (waiting) spares.delete(waiting);
      waiting = null;
      run = 0;
      since = SPARE_EVERY;
    }
  }
  return { current: run, best, spares, reached };
}
