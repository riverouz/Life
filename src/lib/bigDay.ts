// The last stretch before the wedding: when to get the hair cut, which days are big days that
// earn a calm minute, and the numbers for the wedding-morning story.
import { addDays, daysBetween, type Day } from "./dates";

/** The last haircut, days before the wedding: it settles in by then and still looks fresh. */
export const LAST_CUT = 6;
/** Earlier cuts every three weeks, counted back from the last one. */
export const CUT_EVERY = 21;
/** The beard is shaped close to the day. */
export const BEARD_LINE = 2;

export type CutKind = "cut" | "lastCut" | "beard";
export interface CutStep {
  kind: CutKind;
  daysBefore: number;
  day: Day;
}

/**
 * Haircut and beard days still ahead (today included), soonest first. Cuts every three weeks back
 * from the last cut, at most three of them; the beard line-up two days before. Steps you switched
 * off in the groom list (haircut, beard) stay out.
 */
export function cutPlan(left: number, wedding: Day, off: readonly string[] = []): CutStep[] {
  if (!Number.isFinite(left) || left < 0) return [];
  const out: CutStep[] = [];
  if (!off.includes("haircut")) {
    for (let k = 2; k >= 0; k--) {
      const d = LAST_CUT + k * CUT_EVERY;
      if (d <= left) out.push({ kind: k === 0 ? "lastCut" : "cut", daysBefore: d, day: addDays(wedding, -d) });
    }
  }
  if (!off.includes("beard") && BEARD_LINE <= left) out.push({ kind: "beard", daysBefore: BEARD_LINE, day: addDays(wedding, -BEARD_LINE) });
  return out.sort((a, b) => b.daysBefore - a.daysBefore);
}

/** The haircut or beard step that falls today, if any. */
export function cutToday(left: number, wedding: Day, off: readonly string[] = []): CutStep | null {
  return cutPlan(left, wedding, off).find((s) => s.daysBefore === left) ?? null;
}

export type BigDay = "wedding" | "eve" | "fitting";

/** A day that earns a calm minute: the wedding, the night before, or a suit fitting. */
export function bigDayOf(today: Day, wedding: Day, fittings: readonly Day[]): BigDay | null {
  const left = daysBetween(today, wedding);
  if (left === 0) return "wedding";
  if (left === 1) return "eve";
  if (fittings.includes(today)) return "fitting";
  return null;
}

/** Tension on a 1 (calm) to 5 (very tense) scale. */
export const TENSE = [1, 2, 3, 4, 5] as const;
/** The calm check's breathing, in seconds. */
export const CALM_SECS = 30;

export const calmId = (day: Day) => `calm-${day}`;

/** The longest run of days in a row. */
export function bestRun(days: Iterable<Day>): number {
  const sorted = [...new Set(days)].sort();
  let best = 0;
  let run = 0;
  let prev: Day | null = null;
  for (const d of sorted) {
    run = prev && addDays(prev, 1) === d ? run + 1 : 1;
    best = Math.max(best, run);
    prev = d;
  }
  return best;
}

export interface JourneyFacts {
  /** Days from the journey's first day to the wedding. */
  days: number;
  startKg: number | null;
  nowKg: number | null;
  /** Negative is down. Null without two weights. */
  changeKg: number | null;
  /** Longest run of active days. */
  bestRun: number;
  workouts: number;
  /** Days with any tick. */
  activeDays: number;
}

/** The journey in a few numbers, for the wedding-morning story. */
export function journeyFacts(i: {
  start: Day;
  wedding: Day;
  startKg: number | null;
  weights: readonly { day: Day; weightKg: number }[];
  active: Iterable<Day>;
  workouts: number;
}): JourneyFacts {
  const active = [...new Set(i.active)].filter((d) => d >= i.start && d <= i.wedding);
  const sorted = [...i.weights]
    .filter((w) => w.day <= i.wedding && Number.isFinite(w.weightKg) && w.weightKg > 0)
    .sort((a, b) => a.day.localeCompare(b.day));
  const startKg = i.startKg != null && Number.isFinite(i.startKg) && i.startKg > 0 ? i.startKg : (sorted[0]?.weightKg ?? null);
  const nowKg = sorted.length ? sorted[sorted.length - 1].weightKg : null;
  const changeKg = startKg != null && nowKg != null && sorted.length ? Math.round((nowKg - startKg) * 10) / 10 : null;
  return {
    days: Math.max(0, daysBetween(i.start, i.wedding)),
    startKg,
    nowKg,
    changeKg,
    bestRun: bestRun(active),
    workouts: i.workouts,
    activeDays: active.length,
  };
}

export const journeyStoryId = (wedding: Day) => `journey-story-${wedding}`;
