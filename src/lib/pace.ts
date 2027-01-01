import { addDays, daysBetween, type Day } from "./dates";
import { weightPlan } from "./journey";
import { projectWeight, type Point } from "./weightTrend";

// "Am I on pace for the wedding?" in one place: the weight trend carried to the day against
// the goal, plus how steady sleep and habits have been lately. All pure, so it's tested.

export type Level = "good" | "ok" | "low";
export type Verdict = "ahead" | "on" | "close" | "behind" | "early";

export interface PaceInput {
  points: Point[];
  startKg: number;
  goalKg: number | null;
  journeyStart: Day;
  wedding: Day;
  today: Day;
  /** Hours slept by night. */
  sleep: ReadonlyMap<Day, number>;
  /** A day's habit completion, 0..1, or null when nothing was due (away, no habits). */
  habitsOn: (day: Day) => number | null;
}

export interface Pace {
  verdict: Verdict;
  weight: {
    currentKg: number;
    goalKg: number;
    /** Where today's trend lands on the wedding day; null when there isn't a downward trend yet. */
    projectedKg: number | null;
    /** The day the trend reaches the goal, when that's before the wedding. */
    goalOn: Day | null;
    status: "ahead" | "on" | "behind";
    reached: boolean;
  } | null;
  /** Share of logged nights with 7 hours or more, last two weeks. */
  sleep: { frac: number; level: Level } | null;
  /** Average habit completion, last two weeks. */
  habits: { frac: number; level: Level } | null;
}

export const PACE_DAYS = 14;
const level = (frac: number, good: number, ok: number): Level => (frac >= good ? "good" : frac >= ok ? "ok" : "low");

export function pace(i: PaceInput): Pace {
  const since = addDays(i.today, -(PACE_DAYS - 1));
  const days = Array.from({ length: PACE_DAYS }, (_, k) => addDays(since, k));

  const nights = days.map((d) => i.sleep.get(d)).filter((h): h is number => h != null && Number.isFinite(h) && h > 0);
  const sleep = nights.length >= 4 ? (() => {
    const frac = nights.filter((h) => h >= 7).length / nights.length;
    return { frac, level: level(frac, 0.7, 0.45) };
  })() : null;

  // Habits look at the two weeks before today: today is still in progress.
  const kept = days.map((d) => addDays(d, -1)).map(i.habitsOn).filter((f): f is number => f != null && Number.isFinite(f));
  const habits = kept.length >= 4 ? (() => {
    const frac = kept.reduce((a, b) => a + b, 0) / kept.length;
    return { frac, level: level(frac, 0.75, 0.5) };
  })() : null;

  const last = i.points.at(-1);
  const plan = last ? weightPlan({ startKg: i.startKg, startDay: i.journeyStart, goalKg: i.goalKg, today: i.today, wedding: i.wedding, currentKg: last.avg }) : null;
  let weight: Pace["weight"] = null;
  if (plan && last) {
    const proj = projectWeight(i.points, i.today, i.wedding, plan.goalKg);
    // A trend that lands on the goal by the day counts as on pace, whatever the straight line says.
    const status = plan.reached ? "ahead" : plan.status === "behind" && proj && proj.projected <= plan.goalKg + 0.3 ? "on" : plan.status;
    weight = { currentKg: last.avg, goalKg: plan.goalKg, projectedKg: proj ? proj.projected : null, goalOn: proj?.reachesFloorOn ?? null, status, reached: plan.reached };
  }

  return { verdict: verdictOf(weight, sleep, habits, i.points.length), weight, sleep, habits };
}

function verdictOf(weight: Pace["weight"], sleep: Pace["sleep"], habits: Pace["habits"], weighIns: number): Verdict {
  const parts = [sleep?.level, habits?.level].filter((l): l is Level => l != null);
  if (!weight && parts.length === 0) return "early";
  if (weight && weighIns < 3 && parts.length === 0) return "early";
  const lows = parts.filter((l) => l === "low").length;
  const goods = parts.filter((l) => l === "good").length;
  const w = weight?.status ?? null;
  if (w === "behind") return lows > 0 || parts.length === 0 ? "behind" : "close";
  if (lows > 0) return "close";
  if ((w === "ahead" || w === null) && goods === parts.length && parts.length > 0) return w === "ahead" ? "ahead" : "on";
  return "on";
}

/** Days from the start of the journey to the wedding, as a 0..1 position for a date. */
export function journeyX(day: Day, start: Day, wedding: Day): number {
  const total = daysBetween(start, wedding);
  const elapsed = daysBetween(start, day);
  if (!Number.isFinite(total) || !Number.isFinite(elapsed)) return 0;
  const span = Math.max(1, total);
  return Math.min(1, Math.max(0, elapsed / span));
}
