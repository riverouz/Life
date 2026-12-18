import { addDays, type Day } from "./dates";
import type { Imported } from "./health";
import type { Pace } from "./pace";

/* What's working: links between your own days -------------------------------- */

export type FindingId = "sleepMood" | "stepsSleep" | "stepsMood";

export interface Finding {
  id: FindingId;
  /** Average on the good side and on the other side, in the outcome's unit (mood 1..5, sleep hours). */
  withAvg: number;
  withoutAvg: number;
  nWith: number;
  nWithout: number;
  /** How big the gap is, so the strongest can go first. */
  strength: number;
}

/** Fewer days than this on either side and it's noise. */
export const MIN_EACH_SIDE = 4;
/** How far back to look. */
export const WORKING_DAYS = 60;
export const GOOD_SLEEP = 7;
export const GOOD_STEPS = 7000;

function split(pairs: [boolean, number][]) {
  const yes = pairs.filter(([g]) => g).map(([, v]) => v);
  const no = pairs.filter(([g]) => !g).map(([, v]) => v);
  if (yes.length < MIN_EACH_SIDE || no.length < MIN_EACH_SIDE) return null;
  const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
  return { withAvg: avg(yes), withoutAvg: avg(no), nWith: yes.length, nWithout: no.length };
}

/**
 * Up to two plain links in your own data, strongest first. Only links that point
 * the hopeful way and are big enough to notice: a good night and a better mood,
 * a walking day and a longer night after it. Correlation, not cause.
 */
export function whatsWorking({
  sleep,
  moods,
  watch,
  today,
}: {
  /** Hours by the morning the night ended. */
  sleep: ReadonlyMap<Day, number>;
  moods: ReadonlyMap<Day, number>;
  watch: ReadonlyMap<Day, Imported>;
  today: Day;
}): Finding[] {
  const days = Array.from({ length: WORKING_DAYS }, (_, i) => addDays(today, -i));
  const out: Finding[] = [];

  // Last night's sleep against today's mood.
  const sm = split(
    days.flatMap((d): [boolean, number][] => {
      const h = sleep.get(d);
      const m = moods.get(d);
      return h != null && h > 0 && m != null ? [[h >= GOOD_SLEEP, m]] : [];
    }),
  );
  if (sm && sm.withAvg - sm.withoutAvg >= 0.4) out.push({ id: "sleepMood", ...sm, strength: (sm.withAvg - sm.withoutAvg) / 0.4 });

  // A day's steps against the night after it. Today's steps aren't finished yet.
  const ss = split(
    days.slice(1).flatMap((d): [boolean, number][] => {
      const steps = watch.get(d)?.steps;
      const h = sleep.get(addDays(d, 1));
      return steps != null && steps > 0 && h != null && h > 0 ? [[steps >= GOOD_STEPS, h]] : [];
    }),
  );
  if (ss && ss.withAvg - ss.withoutAvg >= 0.33) out.push({ id: "stepsSleep", ...ss, strength: (ss.withAvg - ss.withoutAvg) / 0.33 });

  // A day's steps against that day's mood.
  const smo = split(
    days.slice(1).flatMap((d): [boolean, number][] => {
      const steps = watch.get(d)?.steps;
      const m = moods.get(d);
      return steps != null && steps > 0 && m != null ? [[steps >= GOOD_STEPS, m]] : [];
    }),
  );
  if (smo && smo.withAvg - smo.withoutAvg >= 0.4) out.push({ id: "stepsMood", ...smo, strength: (smo.withAvg - smo.withoutAvg) / 0.4 });

  return out.sort((a, b) => b.strength - a.strength).slice(0, 2);
}

/* Resting heart rate ----------------------------------------------------------- */

/** Your usual resting heart rate: the median of the 14 days before today, with at least 5 readings. */
export function restingBaseline(watch: ReadonlyMap<Day, Imported>, today: Day): number | null {
  const xs = Array.from({ length: 14 }, (_, i) => watch.get(addDays(today, -(i + 1)))?.resting).filter(
    (v): v is number => typeof v === "number" && v > 0,
  );
  if (xs.length < 5) return null;
  xs.sort((a, b) => a - b);
  const mid = Math.floor(xs.length / 2);
  return xs.length % 2 ? xs[mid] : (xs[mid - 1] + xs[mid]) / 2;
}

/* Wedding readiness -------------------------------------------------------------- */

export type ReadyPart = "sleep" | "move" | "habits" | "weight";

export interface Readiness {
  /** 0..100. */
  score: number;
  /** Each part's own score, 0..1, with what it rests on. Missing parts are left out. */
  parts: { id: ReadyPart; value: number; n?: number; avg?: number; state?: "ahead" | "on" | "behind" | "reached" }[];
  /** The part with the most room to lift the score. */
  lift: ReadyPart | null;
  /** Points up or down against the week before, on the parts both weeks have. */
  change: number | null;
}

const WEIGHTS: Record<ReadyPart, number> = { sleep: 0.3, move: 0.25, habits: 0.25, weight: 0.2 };
const WEIGHT_SCORE = { ahead: 1, on: 0.85, behind: 0.45 } as const;
export const READY_TARGET_SLEEP = 7.5;

function weekParts(
  end: Day,
  i: { sleep: ReadonlyMap<Day, number>; watch: ReadonlyMap<Day, Imported>; habitsOn: (d: Day) => number | null },
) {
  const parts: Readiness["parts"] = [];
  // Seven nights ending this morning.
  const nights = Array.from({ length: 7 }, (_, k) => i.sleep.get(addDays(end, -k))).filter((h): h is number => h != null && h > 0);
  if (nights.length >= 3) {
    const avg = nights.reduce((a, b) => a + b, 0) / nights.length;
    parts.push({ id: "sleep", value: avg2(nights.map((h) => Math.min(1, h / READY_TARGET_SLEEP))), n: nights.length, avg });
  }
  // Seven full days before today.
  const week = Array.from({ length: 7 }, (_, k) => addDays(end, -(k + 1)));
  const steps = week.map((d) => i.watch.get(d)?.steps).filter((s): s is number => s != null && s > 0);
  if (steps.length >= 3) {
    parts.push({ id: "move", value: avg2(steps.map((s) => Math.min(1, s / GOOD_STEPS))), n: steps.length, avg: steps.reduce((a, b) => a + b, 0) / steps.length });
  }
  const kept = week.map(i.habitsOn).filter((f): f is number => f != null);
  if (kept.length >= 3) parts.push({ id: "habits", value: avg2(kept), n: kept.length, avg: avg2(kept) });
  return parts;
}

const avg2 = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

function scoreOf(parts: Readiness["parts"]): number | null {
  if (parts.length < 2) return null;
  const w = parts.reduce((a, p) => a + WEIGHTS[p.id], 0);
  return Math.round((parts.reduce((a, p) => a + p.value * WEIGHTS[p.id], 0) / w) * 100);
}

/**
 * One weekly number for how ready the week made you: sleep, movement, habits and
 * weight pace, each 0..1, weighted and put on 0..100. Null until two parts have
 * enough days behind them.
 */
export function readiness(i: {
  today: Day;
  sleep: ReadonlyMap<Day, number>;
  watch: ReadonlyMap<Day, Imported>;
  habitsOn: (d: Day) => number | null;
  weight: Pace["weight"];
}): Readiness | null {
  const parts = weekParts(i.today, i);
  if (i.weight) {
    const state = i.weight.reached ? "reached" : i.weight.status;
    parts.push({ id: "weight", value: state === "reached" ? 1 : WEIGHT_SCORE[i.weight.status], state });
  }
  const score = scoreOf(parts);
  if (score == null) return null;
  // Lift: the part whose gap to full counts for the most points.
  const gaps = parts.map((p) => ({ id: p.id, gain: (1 - p.value) * WEIGHTS[p.id] })).sort((a, b) => b.gain - a.gain);
  const lift = gaps[0] && gaps[0].gain > 0.02 ? gaps[0].id : null;
  // Last week leaves weight out: there's no record of last week's pace.
  const prev = weekParts(addDays(i.today, -7), i);
  const ids = new Set(prev.map((p) => p.id));
  const now = scoreOf(parts.filter((p) => ids.has(p.id)));
  const before = scoreOf(prev.filter((p) => parts.some((q) => q.id === p.id)));
  return { score, parts, lift, change: now != null && before != null ? now - before : null };
}
