import { addDays, type Day } from "./dates";
import type { Imported } from "./health";

/** One night as the watch saw it, in minutes after midnight of the evening it began: 0:40 is 1480, 8:05 the next morning 1925. */
export type Sleep = { day: Day; from: number; to: number };
export type BedTimes = {
  /** One place per day, null where the watch saw nothing. */
  nights: (Sleep | null)[];
  /** The usual time asleep and awake, and how far a night usually is from them, in minutes. */
  from: number; to: number; off: number;
};
const CLOCK_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;
const middle = (xs: number[]) => { const s = [...xs].sort((a, b) => a - b), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };

export function bedTimes(watch: ReadonlyMap<Day, Imported>, today: Day, n: number): BedTimes | null {
  if (!Number.isFinite(n) || n < 3) return null;
  const count = Math.floor(n);
  const nights = Array.from({ length: count }, (_, i) => addDays(today, i - count + 1)).map((day): Sleep | null => {
    const x = watch.get(day);
    if (!x?.wake || x.bed === undefined || !Number.isFinite(x.bed)) return null;
    const match = CLOCK_RE.exec(x.wake.trim());
    if (!match) return null;
    const to = 1440 + Number(match[1]) * 60 + Number(match[2]);
    return to - x.bed > 60 && to - x.bed < 1080 ? { day, from: x.bed, to } : null;
  });
  const got = nights.filter((x): x is Sleep => !!x);
  if (got.length < 3) return null;
  const from = middle(got.map((x) => x.from)), to = middle(got.map((x) => x.to));
  return { nights, from, to, off: Math.round(middle(got.flatMap((x) => [Math.abs(x.from - from), Math.abs(x.to - to)]))) };
}
/** Minutes on that scale as a time of day. */
export const timeOf = (min: number) => {
  const safe = Number.isFinite(min) ? min : 0;
  const m = ((Math.round(safe / 5) * 5) % 1440 + 1440) % 1440;
  return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")}`;
};
