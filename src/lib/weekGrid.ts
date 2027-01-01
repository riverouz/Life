import { addDays, type Day } from "./dates";

export type GridRow = "habits" | "water" | "sleep" | "gym";
export type GridInput = {
  /** Share of the day's habits that were done, or null when nothing was due. */
  habits: (d: Day) => number | null;
  water: ReadonlyMap<Day, { count: number; goal: number }>;
  sleep: ReadonlyMap<Day, number>;
  gym: ReadonlySet<Day>;
  /** Hours that make a full night, when a hand has set its own. */
  night?: number;
};

/** Seven hours is a full night. */
const NIGHT = 7;
const cap = (n: number) => (Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : 0);

/** How full each of the seven days up to `end` is, for each row. null means nothing was noted. */
export function weekGrid(end: Day, i: GridInput): { days: Day[]; rows: Record<GridRow, (number | null)[]> } {
  const days = Array.from({ length: 7 }, (_, k) => addDays(end, k - 6));
  const nightGoal = i.night != null && Number.isFinite(i.night) && i.night > 0 ? i.night : NIGHT;
  return {
    days,
    rows: {
      habits: days.map((d) => { const v = i.habits(d); return v === null ? null : cap(v); }),
      water: days.map((d) => {
        const w = i.water.get(d);
        if (!w || !Number.isFinite(w.count) || w.count <= 0) return null;
        const goal = Number.isFinite(w.goal) && w.goal > 0 ? w.goal : 8;
        return cap(w.count / goal);
      }),
      sleep: days.map((d) => {
        const h = i.sleep.get(d);
        return h != null && Number.isFinite(h) && h > 0 ? cap(h / nightGoal) : null;
      }),
      gym: days.map((d) => (i.gym.has(d) ? 1 : null)),
    },
  };
}

/** The same for a week with today in it. Today isn't over, so what is still open today isn't held against the week. */
export const weekShare = (w: { days: readonly Day[]; rows: Pick<Record<GridRow, (number | null)[]>, "habits"> }, today: Day): number | null => weekPercent(w.rows.habits.map((v, i) => (w.days[i] === today && v !== null && v < 1 ? null : v)));

/** The week as one number from 0 to 100: habits over the days that had any. */
export function weekPercent(habits: readonly (number | null)[]): number | null {
  const got = habits.filter((x): x is number => x !== null && Number.isFinite(x));
  return got.length ? Math.round((100 * got.reduce((a, b) => a + b, 0)) / got.length) : null;
}
