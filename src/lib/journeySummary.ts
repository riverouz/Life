import { addDays, daysBetween, type Day } from "./dates";
import type { Habit } from "./db";
import { isDue, scheduleOf } from "./schedule";

export type JourneySummary = {
  consistencyPct: number | null;
  workouts30: number;
  weightDelta30: number | null;
  bestCurrentStreak: number;
};

/**
 * Pure 30-day executive summary for the Journey studio strip.
 * Matches MonthTab/weekShare rules by excluding away days and an unfinished today.
 */
export function computeJourneySummary(opts: {
  today: Day;
  habits: readonly Habit[];
  doneFor: (id: string) => ReadonlySet<Day>;
  isAway: (d: Day) => boolean;
  workoutDays: ReadonlySet<Day>;
  weights: readonly { day: Day; weightKg: number }[];
  bestCurrentStreak: number;
}): JourneySummary {
  const { today, habits, doneFor, isAway, workoutDays, weights, bestCurrentStreak } = opts;
  const from = addDays(today, -29);

  let eligibleTotal = 0;
  let doneTotal = 0;
  let workouts30 = 0;

  for (let i = 0; i < 30; i++) {
    const d = addDays(from, i);
    if (workoutDays.has(d)) workouts30++;
    if (isAway(d)) continue;
    const due = habits.filter((h) => isDue(scheduleOf(h), d));
    if (!due.length) continue;
    const done = due.filter((h) => doneFor(h.id).has(d)).length;
    if (d === today && done < due.length) continue;
    eligibleTotal += due.length;
    doneTotal += done;
  }

  const consistencyPct = eligibleTotal > 0 ? Math.round((doneTotal / eligibleTotal) * 100) : null;

  const usable = weights.filter((w) => w.day <= today).slice().sort((a, b) => a.day.localeCompare(b.day));
  let weightDelta30: number | null = null;
  if (usable.length >= 2) {
    const latest = usable[usable.length - 1];
    const cutoff = addDays(today, -21);
    const earlier = usable.filter((w) => w.day <= cutoff).at(-1) ?? usable[0];
    if (earlier.day !== latest.day && daysBetween(earlier.day, latest.day) >= 7) {
      weightDelta30 = Math.round((latest.weightKg - earlier.weightKg) * 10) / 10;
    }
  }

  return { consistencyPct, workouts30, weightDelta30, bestCurrentStreak };
}
