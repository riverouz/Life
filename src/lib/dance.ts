import { addDays, type Day } from "./dates";

export type DanceRow = { day: Day; min: number };

/** Minutes danced on each of the last 7 days (oldest first), the week's total and the all-time total. */
export function danceSummary(rows: DanceRow[], today: Day) {
  const byDay = new Map<Day, number>();
  for (const r of rows) byDay.set(r.day, (byDay.get(r.day) ?? 0) + Math.max(0, r.min || 0));
  const week = Array.from({ length: 7 }, (_, i) => {
    const day = addDays(today, i - 6);
    return { day, min: byDay.get(day) ?? 0 };
  });
  const weekMin = week.reduce((s, d) => s + d.min, 0);
  let total = 0;
  for (const v of byDay.values()) total += v;
  const level = total >= 300 ? 3 : total >= 120 ? 2 : total >= 30 ? 1 : 0;
  return { week, weekMin, total, today: byDay.get(today) ?? 0, level } as const;
}
