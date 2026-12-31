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

/* Several fittings, with measurements and a check against the weight trend ---------- */

export interface Fitting {
  id: string;
  day: Day;
  /** Centimetres the tailor took, when you noted them. */
  chest: number | null;
  waist: number | null;
}

const cm = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v >= 20 && v <= 250 ? Math.round(v * 10) / 10 : null);

/** Fittings from the "suit" entries, oldest first. */
export function fittingsOf(rows: { id: string; day: Day | null; data: Record<string, unknown>; deleted?: boolean }[]): Fitting[] {
  return rows
    .filter((r) => !r.deleted && r.day && /^\d{4}-\d{2}-\d{2}$/.test(r.day))
    .map((r) => ({ id: r.id, day: r.day as Day, chest: cm(r.data.chest), waist: cm(r.data.waist) }))
    .sort((a, b) => a.day.localeCompare(b.day));
}

/** The weight that went into a fitting: the last one on or before it, else the first within 3 days after. */
function weightAt(day: Day, sorted: { day: Day; weightKg: number }[]): number | null {
  const before = sorted.filter((w) => w.day <= day).at(-1);
  const after = sorted.find((w) => w.day > day && daysBetween(day, w.day) <= 3);
  return (before ?? after)?.weightKg ?? null;
}

const r1 = (n: number) => Math.round(n * 10) / 10;

export interface SuitCheck {
  last: Fitting | null;
  next: Fitting | null;
  /** Since the last fitting: the weight then against where you're heading on the day. */
  fit: { atKg: number; dayKg: number; delta: number; ok: boolean; projected: boolean } | null;
  /** Before the next fitting: how much your trend still moves between it and the day. */
  drift: { kg: number; ok: boolean } | null;
  /** The waist the tailor took last time against your latest waist log after it. */
  waist: { atCm: number; nowCm: number; delta: number } | null;
}

/**
 * Will the suit still fit? Takes the weight at the last fitting and compares it
 * with where your trend lands on the wedding day (or your latest weight, with no
 * trend yet). With a fitting still to come, says how much the trend moves after it.
 */
export function suitCheck(i: {
  fittings: Fitting[];
  today: Day;
  wedding: Day;
  weights: { day: Day; weightKg: number }[];
  /** Kilos a week from the weight trend (negative when losing), null with no trend. */
  perWeek: number | null;
  /** Where the trend lands on the day, null with no trend. */
  projectedKg: number | null;
  waists?: { day: Day; cm: number }[];
}): SuitCheck {
  const sorted = [...i.weights].sort((a, b) => a.day.localeCompare(b.day));
  const upToDay = i.fittings.filter((f) => f.day <= i.wedding);
  const last = upToDay.filter((f) => f.day <= i.today).at(-1) ?? null;
  const next = upToDay.find((f) => f.day > i.today) ?? null;

  let fit: SuitCheck["fit"] = null;
  if (last) {
    const atKg = weightAt(last.day, sorted);
    const latest = sorted.at(-1)?.weightKg ?? null;
    const dayKg = i.projectedKg ?? latest;
    if (atKg != null && dayKg != null) {
      const delta = r1(dayKg - atKg);
      fit = { atKg, dayKg: r1(dayKg), delta, ok: Math.abs(delta) <= SUIT_MARGIN_KG, projected: i.projectedKg != null };
    }
  }

  let drift: SuitCheck["drift"] = null;
  if (next && i.perWeek != null) {
    const kg = r1((i.perWeek * daysBetween(next.day, i.wedding)) / 7);
    drift = { kg, ok: Math.abs(kg) <= SUIT_MARGIN_KG };
  }

  let waist: SuitCheck["waist"] = null;
  if (last?.waist != null && i.waists?.length) {
    const after = [...i.waists].sort((a, b) => a.day.localeCompare(b.day)).filter((w) => w.day > last.day).at(-1);
    if (after) waist = { atCm: last.waist, nowCm: after.cm, delta: r1(after.cm - last.waist) };
  }

  return { last, next, fit, drift, waist };
}
