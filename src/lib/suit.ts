import { daysBetween, type Day } from "./dates";

/** Once the suit is fitted, staying within this many kilos keeps it fitting on the day. */
export const SUIT_MARGIN_KG = 2;

export type SuitStatus =
  | { phase: "before"; inDays: number }
  | { phase: "after"; atKg: number | null; nowKg: number | null; delta: number | null; ok: boolean };

/** Where the suit fitting stands against the weight log (days ascending or not). */
export function suitStatus(fitting: Day, today: Day, weights: { day: Day; weightKg: number }[]): SuitStatus {
  if (today < fitting) return { phase: "before", inDays: daysBetween(today, fitting) };
  const sorted = [...weights].sort((a, b) => a.day.localeCompare(b.day));
  // The weight that went into the fitting: the last one on or before it, else the first within 3 days after.
  const before = sorted.filter((w) => w.day <= fitting).at(-1);
  const after = sorted.find((w) => w.day > fitting && daysBetween(fitting, w.day) <= 3);
  const at = before ?? after ?? null;
  const now = sorted.at(-1) ?? null;
  const delta = at && now && now.day > at.day ? Math.round((now.weightKg - at.weightKg) * 10) / 10 : at && now ? 0 : null;
  return {
    phase: "after",
    atKg: at?.weightKg ?? null,
    nowKg: now?.weightKg ?? null,
    delta,
    ok: delta === null || Math.abs(delta) <= SUIT_MARGIN_KG,
  };
}
