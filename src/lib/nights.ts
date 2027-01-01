import type { Day } from "./dates";

/** A night's place on the card, from 0 (top, falling asleep) to 1 (bottom, waking). */
export type Bar = { from: number; to: number };
export type Nights = { bars: (Bar | null)[]; marks: { at: number; label: string }[] };

const CLOCK_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;
const minutes = (hhmm: string): number | null => {
  const m = CLOCK_RE.exec(hhmm.trim());
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
};
/** Fewer nights with a known hour than this and the clock would be mostly guesswork. */
const KNOWN = 3;

/**
 * Nights laid on one clock: each hangs from the hour it began to the hour it ended. A night whose waking
 * nobody noted lies where the others usually end. Where too few hours are known they all stand on one
 * line instead, as long as they were, and no hours are named.
 */
export function nightsOf(days: readonly Day[], sleep: ReadonlyMap<Day, number>, wake: ReadonlyMap<Day, string>): Nights {
  const hours = days.map((d) => {
    const h = sleep.get(d);
    return h != null && Number.isFinite(h) && h > 0 ? h : null;
  });
  const known = days
    .flatMap((d, i) => {
      const at = wake.get(d);
      const mins = at ? minutes(at) : null;
      return hours[i] && mins !== null ? [mins] : [];
    })
    .sort((a, b) => a - b);
  if (known.length < KNOWN) {
    const top = Math.max(8, ...hours.map((h) => h ?? 0));
    return { bars: hours.map((h) => (h ? { from: Math.max(0, 1 - h / top), to: 1 } : null)), marks: [] };
  }
  const usual = known[known.length >> 1];
  const lie = days.map((d, i) => {
    const h = hours[i];
    if (!h) return null;
    const at = wake.get(d);
    const to = (at ? minutes(at) : null) ?? usual;
    return { from: to - h * 60, to };
  });
  const got = lie.filter((x) => x !== null);
  if (!got.length) return { bars: days.map(() => null), marks: [] };
  const lo = Math.min(...got.map((x) => x.from)) - 15, hi = Math.max(...got.map((x) => x.to)) + 15, all = Math.max(1, hi - lo);
  const marks: Nights["marks"] = [];
  for (let m = Math.ceil(lo / 240) * 240; m <= hi; m += 240) {
    const at = (m - lo) / all;
    // One at the very edge would sit on the rim of the card.
    if (at > 0.04 && at < 0.96) marks.push({ at, label: `${(((m / 60) % 24) + 24) % 24}:00` });
  }
  return { bars: lie.map((x) => x && { from: (x.from - lo) / all, to: (x.to - lo) / all }), marks };
}
