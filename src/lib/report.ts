import { addDays, type Day } from "./dates";
import { sleepWeek } from "./care";

export interface ReportInput {
  /** First day of the span (a Saturday for the weekly report). */
  start: Day;
  /** Days in the span. 7 unless it's a month. */
  length?: number;
  sleep: ReadonlyMap<Day, number>;
  moods: ReadonlyMap<Day, number>;
  water: ReadonlyMap<Day, { count: number; goal: number }>;
  weights: readonly { day: Day; weightKg: number }[];
  workoutDays: ReadonlySet<Day>;
  cravingsWon: number;
  journalCount: number;
}

export interface WeekReport {
  sleepAvg: number | null;
  sleepScore: number | null;
  waterDays: number;
  workouts: number;
  moodAvg: number | null;
  /** kg change across the week (negative = lost), null with fewer than 2 weigh-ins. */
  weightDelta: number | null;
  cravingsWon: number;
  journalCount: number;
}

const round1 = (n: number) => Math.round(n * 10) / 10;

export function weekReport(i: ReportInput): WeekReport {
  const days = Array.from({ length: i.length ?? 7 }, (_, k) => addDays(i.start, k));
  const sleeps = days.flatMap((d) => (i.sleep.has(d) ? [i.sleep.get(d)!] : []));
  const moods = days.flatMap((d) => (i.moods.has(d) ? [i.moods.get(d)!] : []));
  const sw = sleepWeek(sleeps);
  const ws = i.weights.filter((w) => w.day >= days[0] && w.day <= days[days.length - 1]).sort((a, b) => a.day.localeCompare(b.day));
  return {
    sleepAvg: sw?.avg ?? null,
    sleepScore: sw?.score ?? null,
    waterDays: days.filter((d) => {
      const w = i.water.get(d);
      return w != null && w.goal > 0 && w.count >= w.goal;
    }).length,
    workouts: days.filter((d) => i.workoutDays.has(d)).length,
    moodAvg: moods.length ? round1(moods.reduce((a, b) => a + b, 0) / moods.length) : null,
    weightDelta: ws.length >= 2 ? round1(ws[ws.length - 1].weightKg - ws[0].weightKg) : null,
    cravingsWon: i.cravingsWon,
    journalCount: i.journalCount,
  };
}

export type WeekFocus = "sleep" | "water" | "workouts" | "good";

/**
 * The one row to work on next week: whichever of sleep, water and the gym did worst.
 * Sleep counts by its score, water by days on goal, the gym against three sessions.
 * "good" when all three did well; null with nothing logged at all.
 */
export function weekFocus(r: WeekReport): WeekFocus | null {
  const scores: [WeekFocus, number][] = [
    ["water", r.waterDays / 7],
    ["workouts", Math.min(1, r.workouts / 3)],
  ];
  if (r.sleepScore != null) scores.unshift(["sleep", r.sleepScore / 100]);
  if (r.sleepScore == null && r.waterDays === 0 && r.workouts === 0) return null;
  const [worst, score] = scores.reduce((a, b) => (b[1] < a[1] ? b : a));
  return score >= 0.8 ? "good" : worst;
}

export const JOURNAL_TAGS = ["work", "family", "wedding", "body", "sleep", "food", "money", "friends"] as const;
export type JournalTag = (typeof JOURNAL_TAGS)[number];

/** Last month's span, shown in the first three days of a new month; null otherwise. */
export function lastMonth(today: Day): { start: Day; length: number; key: string } | null {
  const [y, m, d] = today.split("-").map(Number);
  if (d > 3) return null;
  const py = m === 1 ? y - 1 : y;
  const pm = m === 1 ? 12 : m - 1;
  const length = new Date(Date.UTC(py, pm, 0)).getUTCDate();
  const start = `${py}-${String(pm).padStart(2, "0")}-01`;
  return { start, length, key: start.slice(0, 7) };
}
