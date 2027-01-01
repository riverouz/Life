import { addDays, weekday, type Day } from "./dates";
import { t } from "./i18n";
import type { Habit, MealLog } from "./db";

// Weeks start on Saturday, like calendars in Iraq.
export const WEEK_START = 6;

export function weekStartOf(day: Day): Day {
  return addDays(day, -((weekday(day) - WEEK_START + 7) % 7));
}

/** The day whose week the weekly story tells: on Saturday and Sunday the new week has barely begun, so it is the Friday just gone. */
export function storyWeekDay(today: Day): Day {
  const start = weekStartOf(today);
  return today < addDays(start, 2) ? addDays(start, -1) : today;
}

type DoneMap = ReadonlyMap<string, ReadonlySet<Day>>;

// Mood vs habits ----------------------------------------------------------------

export interface MoodLift {
  habit: Habit;
  withAvg: number; // average mood on days the habit was done
  withoutAvg: number; // …and on days it wasn't
  nWith: number;
  nWithout: number;
}

/** Fewer days than this on either side and the comparison is noise. */
export const MIN_DAYS_EACH_SIDE = 3;

/**
 * For each habit: average mood on days you did it vs days you didn't.
 * Only days with a mood logged, on or after the habit started, up to today.
 * Correlation, not causation — the UI words it that way.
 */
export function moodByHabit(habits: Habit[], done: DoneMap, moods: ReadonlyMap<Day, number>, today: Day): MoodLift[] {
  const out: MoodLift[] = [];
  for (const habit of habits) {
    const days = done.get(habit.id);
    let sumW = 0, nW = 0, sumO = 0, nO = 0;
    for (const [day, mood] of moods) {
      if (day > today || day < habit.startDay || !Number.isFinite(mood)) continue;
      if (days?.has(day)) {
        sumW += mood;
        nW++;
      } else {
        sumO += mood;
        nO++;
      }
    }
    if (nW >= MIN_DAYS_EACH_SIDE && nO >= MIN_DAYS_EACH_SIDE) {
      out.push({ habit, withAvg: sumW / nW, withoutAvg: sumO / nO, nWith: nW, nWithout: nO });
    }
  }
  return out.sort((a, b) => b.withAvg - b.withoutAvg - (a.withAvg - a.withoutAvg));
}

// Weekly summary -----------------------------------------------------------------

export interface WeekInput {
  habits: Habit[];
  done: DoneMap;
  water: ReadonlyMap<Day, { count: number; goal: number }>;
  moods: ReadonlyMap<Day, number>;
  sleep: ReadonlyMap<Day, number>;
  meals: MealLog[];
  workoutDays?: ReadonlySet<Day>;
  weights?: ReadonlyMap<Day, number>;
  /** Days that should not count as missed habits, such as time away. */
  away?: (day: Day) => boolean;
}

export interface WeekStats {
  from: Day;
  to: Day;
  habitsDone: number;
  /** Habit-days that count. Today only counts the habits already done: it isn't over. */
  habitsPossible: number;
  waterGoalDays: number;
  /** Days so far that count for water: today only once the goal is hit. */
  waterDays: number;
  moodAvg: number | null;
  sleepAvg: number | null;
  healthyMeals: number;
  mealsLogged: number;
  workouts: number; // days with at least one set
  weightAvg: number | null; // mean of this week's weigh-ins
}

const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);

export function weekStats(from: Day, to: Day, today: Day, input: WeekInput): WeekStats {
  let habitsDone = 0;
  let habitsPossible = 0;
  let waterGoalDays = 0;
  let waterDays = 0;
  const moods: number[] = [];
  const sleeps: number[] = [];
  const weights: number[] = [];
  let workouts = 0;

  for (let d = from; d <= to && d <= today; d = addDays(d, 1)) {
    if (input.away?.(d)) continue;
    for (const h of input.habits) {
      if (h.startDay > d) continue;
      const did = input.done.get(h.id)?.has(d) ?? false;
      if (did) habitsDone++;
      if (did || d < today) habitsPossible++;
    }
    const w = input.water.get(d);
    const hit = !!w && Number.isFinite(w.goal) && w.goal > 0 && Number.isFinite(w.count) && w.count >= w.goal;
    if (hit) waterGoalDays++;
    if (hit || d < today) waterDays++;
    const m = input.moods.get(d);
    if (m != null && Number.isFinite(m)) moods.push(m);
    const s = input.sleep.get(d);
    if (s != null && Number.isFinite(s) && s > 0) sleeps.push(s);
    if (input.workoutDays?.has(d)) workouts++;
    const kg = input.weights?.get(d);
    if (kg != null && Number.isFinite(kg) && kg > 0) weights.push(kg);
  }

  const meals = input.meals.filter((m) => m.quality && m.day >= from && m.day <= to);
  return {
    from,
    to,
    habitsDone,
    habitsPossible,
    waterGoalDays,
    waterDays,
    moodAvg: avg(moods),
    sleepAvg: avg(sleeps),
    healthyMeals: meals.filter((m) => m.quality === "healthy").length,
    mealsLogged: meals.length,
    workouts,
    weightAvg: avg(weights),
  };
}

export const MOODS = [
  { value: 1, emoji: "😞", label: "Rough" },
  { value: 2, emoji: "😕", label: "Low" },
  { value: 3, emoji: "😐", label: "Okay" },
  { value: 4, emoji: "🙂", label: "Good" },
  { value: 5, emoji: "😄", label: "Great" },
] as const;

export function moodLabel(v: number, lang: "en" | "ar" = "en"): string {
  const safe = Number.isFinite(v) ? v : 3;
  const label = MOODS[Math.min(4, Math.max(0, Math.round(safe) - 1))].label;
  if (lang === "en") return label;
  const key = { Rough: "mood.rough", Low: "mood.low", Okay: "mood.ok", Good: "mood.good", Great: "mood.great" } as const;
  return t(lang, key[label]);
}

/** Days in a row with at least one thing done, up to today (today may still be empty). */
export function activeRun(active: ReadonlySet<Day>, today: Day): number {
  let d = active.has(today) ? today : addDays(today, -1);
  let n = 0;
  while (active.has(d)) {
    n++;
    d = addDays(d, -1);
  }
  return n;
}
