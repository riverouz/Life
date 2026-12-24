import { addDays, daysBetween, type Day } from "./dates";
import type { WeightLog } from "./db";

export interface Point {
  day: Day;
  kg: number;
  avg: number; // trailing 7-calendar-day mean
}

/** Trailing 7-day average: daily scale noise (water, salt) hides the real trend. */
export function withAverage(logs: WeightLog[]): Point[] {
  return logs.map((w, i) => {
    let sum = 0;
    let n = 0;
    for (let j = i; j >= 0 && daysBetween(logs[j].day, w.day) < 7; j--) {
      sum += logs[j].weightKg;
      n++;
    }
    return { day: w.day, kg: w.weightKg, avg: sum / n };
  });
}

/** The middle of the week around each reading, for drawing: a trailing mean would always run a little behind. */
export function smooth(series: ReadonlyMap<Day, number>, around = 3): Map<Day, number> {
  const all = [...series];
  return new Map(all.map(([day]) => { const near = all.filter(([d]) => Math.abs(daysBetween(d, day)) <= around); return [day, near.reduce((a, [, v]) => a + v, 0) / near.length]; }));
}

export interface Projection {
  perWeek: number; // kg per week (negative = losing)
  projected: number; // estimated kg on the target day (never below the floor)
  /** Set when the line hits the floor (goal weight) before the target day. */
  reachesFloorOn?: Day;
}

/**
 * "If this pace holds": a straight line through the last 4 weeks of 7-day
 * averages. Returns null unless there's enough data AND the trend is genuinely
 * down: the app doesn't forecast gloom.
 */
export function projectWeight(points: Point[], today: Day, target: Day, floorKg = 0): Projection | null {
  const recent = points.filter((p) => p.day >= addDays(today, -28) && p.day <= today);
  if (recent.length < 4) return null;
  const first = recent[0].day;
  const last = recent.at(-1)!;
  if (daysBetween(first, last.day) < 14) return null;
  const ahead = daysBetween(last.day, target);
  if (ahead <= 0) return null;

  const xs = recent.map((p) => daysBetween(first, p.day));
  const ys = recent.map((p) => p.avg);
  const mx = xs.reduce((a, b) => a + b, 0) / xs.length;
  const my = ys.reduce((a, b) => a + b, 0) / ys.length;
  let num = 0;
  let den = 0;
  xs.forEach((x, i) => {
    num += (x - mx) * (ys[i] - my);
    den += (x - mx) ** 2;
  });
  const slope = num / den; // kg per day
  const perWeek = slope * 7;
  if (!(perWeek <= -0.1)) return null;

  const fitted = my + slope * (xs.at(-1)! - mx);
  const projected = fitted + slope * ahead;
  if (projected > floorKg) return { perWeek, projected };
  // Lines don't stop at a goal, people do: cap it and say when.
  const daysToFloor = Math.max(0, Math.ceil((floorKg - fitted) / slope));
  return { perWeek, projected: floorKg, reachesFloorOn: addDays(last.day, daysToFloor) };
}

/**
 * A plateau: at least four weigh-ins spread over the last two to three weeks,
 * and the 7-day average has moved less than 0.3 kg across them. Not shown once
 * the goal is reached (holding steady is the point then).
 */
export function plateau(points: Point[], today: Day, goalKg: number | null, minDays = 14): { days: number; from: Day } | null {
  const recent = points.filter((p) => p.day >= addDays(today, -21) && p.day <= today);
  if (recent.length < 4) return null;
  const first = recent[0];
  const last = recent.at(-1)!;
  const days = daysBetween(first.day, last.day);
  if (days < minDays || daysBetween(last.day, today) > 4) return null;
  if (goalKg != null && last.avg <= goalKg + 0.5) return null;
  const avgs = recent.map((p) => p.avg);
  if (Math.max(...avgs) - Math.min(...avgs) >= 0.6) return null;
  if (Math.abs(last.avg - first.avg) >= 0.3) return null;
  return { days, from: first.day };
}

/** Kilos lost as something you'd have to carry. Biggest that fits; nothing under a kilo. */
export const THINGS = [20, 15, 10, 7, 5, 3, 2, 1] as const;
export function lostAsThing(lostKg: number): (typeof THINGS)[number] | null {
  return THINGS.find((k) => lostKg >= k) ?? null;
}

/** The one small change a plateau note suggests, from the weakest part of the week. */
export function plateauTip(parts: readonly { id: string; value: number }[]): "walk" | "sleep" | "dinner" {
  const move = parts.find((p) => p.id === "move");
  const sleep = parts.find((p) => p.id === "sleep");
  if (move && move.value < 0.6 && (!sleep || move.value <= sleep.value)) return "walk";
  if (sleep && sleep.value < 0.6) return "sleep";
  return "dinner";
}
