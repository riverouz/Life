import { addDays, daysBetween, type Day } from "./dates";

export interface LookBack {
  then: Day;
  /** Kilos lost since a month ago (positive), only when it's a real drop. */
  lostKg: number | null;
  thenKg: number | null;
  nowKg: number | null;
  /** What you wrote a month ago, trimmed. */
  note: string | null;
}

/**
 * A month ago today: the weight then against now (only when it went down) and the journal line from that day.
 * Null when there's nothing kind to show.
 */
export function lookBack(
  weights: readonly { day: Day; weightKg: number }[],
  notes: readonly { day: Day | null; text: string }[],
  today: Day,
  days = 30,
): LookBack | null {
  const then = addDays(today, -days);
  let thenW: { day: Day; weightKg: number } | null = null;
  for (const w of weights) {
    if (!Number.isFinite(w.weightKg) || w.weightKg <= 0) continue;
    const gap = Math.abs(daysBetween(then, w.day));
    if (gap <= 3 && (!thenW || gap < Math.abs(daysBetween(then, thenW.day)))) thenW = w;
  }
  let nowW: { day: Day; weightKg: number } | null = null;
  for (const w of weights) if (Number.isFinite(w.weightKg) && w.weightKg > 0 && w.day <= today && daysBetween(w.day, today) <= 7 && (!nowW || w.day > nowW.day)) nowW = w;
  const lost = thenW && nowW ? Math.round((thenW.weightKg - nowW.weightKg) * 10) / 10 : null;
  const noteRow = notes.find((n) => n.day && Math.abs(daysBetween(then, n.day)) <= 1 && n.text.trim());
  const note = noteRow ? clip(noteRow.text.trim(), 140) : null;
  const lostKg = lost != null && lost >= 0.3 ? lost : null;
  if (lostKg == null && !note) return null;
  return { then, lostKg, thenKg: lostKg != null ? thenW!.weightKg : null, nowKg: lostKg != null ? nowW!.weightKg : null, note };
}

function clip(s: string, n: number): string {
  const one = s.replace(/\s+/g, " ");
  return one.length > n ? `${one.slice(0, n - 1).trimEnd()}…` : one;
}

/** How far the seesaw leans, in degrees: every kilo shows, and neither end ever touches the ground. */
export const tilt = (lostKg: number): number => (!Number.isFinite(lostKg) || lostKg <= 0 ? 0 : Math.min(15, 5 + lostKg * 1.6));
