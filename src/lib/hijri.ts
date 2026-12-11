import { addDays, type Day } from "./dates";

/** Hijri date (Umm al-Qura), or null where the browser can't do that calendar. */
export function hijriOf(day: Day): { y: number; m: number; d: number } | null {
  try {
    const parts = new Intl.DateTimeFormat("en-u-ca-islamic-umalqura-nu-latn", {
      day: "numeric",
      month: "numeric",
      year: "numeric",
      timeZone: "UTC",
    }).formatToParts(new Date(`${day}T12:00:00Z`));
    const n = (t: string) => Number(parts.find((p) => p.type === t)?.value);
    const out = { y: n("year"), m: n("month"), d: n("day") };
    return Number.isFinite(out.y) && Number.isFinite(out.m) && Number.isFinite(out.d) ? out : null;
  } catch {
    return null;
  }
}

/**
 * Where Ramadan stands. Moon sightings in Iraq can differ by a day, so these
 * are offers, never switches flipped on their own.
 */
export type RamadanPhase =
  | { phase: "soon"; inDays: number; year: number }
  | { phase: "during"; day: number; year: number }
  | { phase: "eid"; year: number };

export function ramadanPhase(day: Day): RamadanPhase | null {
  const h = hijriOf(day);
  if (!h) return null;
  if (h.m === 9) return { phase: "during", day: h.d, year: h.y };
  if (h.m === 10 && h.d <= 3) return { phase: "eid", year: h.y };
  if (h.m === 8 && h.d >= 22) {
    for (let i = 1; i <= 9; i++) {
      const next = hijriOf(addDays(day, i));
      if (next && next.m === 9 && next.d === 1) return { phase: "soon", inDays: i, year: h.y };
    }
  }
  return null;
}
