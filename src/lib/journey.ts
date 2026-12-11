import { addDays, daysBetween, weekday, type Day } from "./dates";

// The road to the wedding: where you are on it, which marks you've reached, and
// what the weight plan asks of this week. All pure, so it's all tested.

export type Phase = "climb" | "stretch" | "final" | "wedding" | "after";

export const daysLeft = (today: Day, wedding: Day) => daysBetween(today, wedding);

export function phaseOf(left: number): Phase {
  if (left < 0) return "after";
  if (left === 0) return "wedding";
  if (left <= 7) return "final";
  if (left <= 30) return "stretch";
  return "climb";
}

/** The calm, sleep-first last week. "auto" turns it on for the final 7 days. */
export function isFinalWeek(left: number, mode: "auto" | "on" | "off"): boolean {
  if (left < 0) return false;
  if (mode === "on") return true;
  if (mode === "off") return false;
  return left <= 7;
}

/** The falcon wears the groom's outfit from the final week through the day after. */
export function falconOutfit(left: number): "none" | "groom" {
  return left <= 7 && left >= -1 ? "groom" : "none";
}

// Milestones ------------------------------------------------------------------

/** Days to go that get a celebration. 0 is the wedding day itself. */
export const MILESTONES = [100, 50, 30, 7, 1, 0] as const;
export type Milestone = (typeof MILESTONES)[number];
export const milestoneId = (m: number) => `m${m}`;

/** Opening the app a day or two late still celebrates; opening it a month late doesn't. */
const GRACE_DAYS = 3;

/** The milestone to celebrate now, if any: closest first, and never one already seen. */
export function milestoneDue(left: number, seen: readonly string[]): Milestone | null {
  for (const m of [...MILESTONES].reverse()) {
    if (seen.includes(milestoneId(m))) continue;
    const grace = m <= 1 ? 0 : GRACE_DAYS;
    if (left <= m && left >= m - grace) return m;
  }
  return null;
}

/** Milestones that have passed without being celebrated: mark them seen so they don't pile up. */
export function milestonesPassed(left: number, seen: readonly string[]): string[] {
  return MILESTONES.filter((m) => left < m - (m <= 1 ? 0 : GRACE_DAYS) && !seen.includes(milestoneId(m))).map(milestoneId);
}

export function nextMilestone(left: number): { m: Milestone; inDays: number } | null {
  const ahead = MILESTONES.filter((m) => m < left);
  if (!ahead.length) return null;
  const m = Math.max(...ahead) as Milestone;
  return { m, inDays: left - m };
}

/** Where each milestone sits on the journey bar (0–100), for the ticks. */
export function milestoneMarks(journeyStart: Day, wedding: Day): { m: Milestone; pct: number }[] {
  const span = daysBetween(journeyStart, wedding);
  if (span <= 0) return [];
  return ([100, 50, 30, 7] as Milestone[])
    .filter((m) => m < span)
    .map((m) => ({ m, pct: ((span - m) / span) * 100 }));
}

// Weight plan -----------------------------------------------------------------

export interface PlanInput {
  startKg: number;
  startDay: Day;
  goalKg: number | null;
  today: Day;
  wedding: Day;
  /** Latest reading (or the 7-day average). Falls back to the start weight. */
  currentKg: number | null;
  /** Measured pace in kg/week (negative = losing), if there's enough data. */
  trendPerWeek?: number | null;
}

export interface WeightPlan {
  goalKg: number;
  currentKg: number;
  remainingKg: number;
  daysLeft: number;
  /** kg per week that still has to come off to land on the goal by the wedding. */
  perWeekKg: number;
  /** Where the straight line from start to goal says you should be today. */
  plannedKg: number;
  /** current − planned: negative means ahead of the line. */
  deltaKg: number;
  status: "ahead" | "on" | "behind";
  /** The weight to aim for a week from today. */
  weekTargetKg: number;
  /** More than ~1 kg a week isn't a pace to chase. */
  tooFast: boolean;
  reached: boolean;
  trendPerWeek: number | null;
}

const round1 = (n: number) => Math.round(n * 10) / 10;
export const SAFE_KG_PER_WEEK = 1;
const ON_PACE_BAND_KG = 0.5;

export function weightPlan(i: PlanInput): WeightPlan | null {
  if (i.goalKg == null || !(i.goalKg > 0) || i.goalKg >= i.startKg) return null;
  const left = daysBetween(i.today, i.wedding);
  const current = i.currentKg ?? i.startKg;
  const remaining = Math.max(0, current - i.goalKg);
  const weeksLeft = Math.max(0, left) / 7;
  const perWeek = weeksLeft > 0 ? remaining / weeksLeft : remaining;
  const span = Math.max(1, daysBetween(i.startDay, i.wedding));
  const elapsed = Math.min(span, Math.max(0, daysBetween(i.startDay, i.today)));
  const planned = i.startKg + (i.goalKg - i.startKg) * (elapsed / span);
  const delta = current - planned;
  const reached = current <= i.goalKg;
  return {
    goalKg: i.goalKg,
    currentKg: current,
    remainingKg: round1(remaining),
    daysLeft: left,
    perWeekKg: round1(perWeek),
    plannedKg: round1(planned),
    deltaKg: round1(delta),
    status: reached || delta <= -ON_PACE_BAND_KG ? "ahead" : delta >= ON_PACE_BAND_KG ? "behind" : "on",
    weekTargetKg: round1(Math.max(i.goalKg, current - Math.min(perWeek, remaining))),
    tooFast: perWeek > SAFE_KG_PER_WEEK,
    reached,
    trendPerWeek: i.trendPerWeek ?? null,
  };
}

/** The date a week from `today`, for labelling the weekly target. */
export const weekAhead = (today: Day) => addDays(today, 7);

export type CountUnit = "days" | "weeks" | "fridays" | "nights" | "workouts" | "meals";
export const COUNT_UNITS: readonly CountUnit[] = ["days", "weeks", "fridays", "nights", "workouts", "meals"];

/**
 * The same countdown in other units, for a tap on the big number: weeks, Fridays left
 * (Friday being the weekend), nights of sleep, workouts at your weekly goal, meals.
 * Counts days from tomorrow up to the day before the wedding for the in-between things.
 */
export function countIn(unit: CountUnit, today: Day, wedding: Day, workoutsPerWeek: number): number {
  const left = Math.max(0, daysBetween(today, wedding));
  switch (unit) {
    case "days":
      return left;
    case "weeks":
      return Math.round((left / 7) * 10) / 10;
    case "nights":
      return left;
    case "meals":
      return left * 3;
    case "workouts":
      return Math.max(0, Math.round((left / 7) * Math.min(7, Math.max(0, workoutsPerWeek))));
    case "fridays": {
      let n = 0;
      for (let i = 1; i < left; i++) if (weekday(addDays(today, i)) === 5) n++;
      return n;
    }
  }
}

/** New Year's Eve and the first three days of January, when the wedding falls in the year that's starting. */
export function weddingYearStarting(today: Day, wedding: Day): number | null {
  const [y, m, d] = today.split("-").map(Number);
  const wy = Number(wedding.slice(0, 4));
  if (m === 12 && d === 31 && wy === y + 1 && wedding > today) return wy;
  if (m === 1 && d <= 3 && wy === y && wedding > today) return wy;
  return null;
}
