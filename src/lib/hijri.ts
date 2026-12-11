import { addDays, weekday, type Day } from "./dates";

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

const HIJRI_MONTHS = {
  en: ["Muharram", "Safar", "Rabi al-Awwal", "Rabi al-Thani", "Jumada al-Ula", "Jumada al-Akhira", "Rajab", "Shaban", "Ramadan", "Shawwal", "Dhu al-Qadah", "Dhu al-Hijjah"],
  ar: ["محرم", "صفر", "ربيع الأول", "ربيع الثاني", "جمادى الأولى", "جمادى الآخرة", "رجب", "شعبان", "رمضان", "شوال", "ذو القعدة", "ذو الحجة"],
} as const;

/** "18 Shawwal 1448", or null where the calendar isn't available. Approximate: sightings can differ by a day. */
export function hijriLabel(day: Day, lang: "en" | "ar"): string | null {
  const h = hijriOf(day);
  if (!h || h.m < 1 || h.m > 12) return null;
  return `${h.d} ${HIJRI_MONTHS[lang][h.m - 1]} ${h.y}`;
}

/** "18 Shawwal", for a date line where the year would crowd it. */
export function hijriShort(day: Day, lang: "en" | "ar"): string | null {
  const h = hijriOf(day);
  if (!h || h.m < 1 || h.m > 12) return null;
  return `${h.d} ${HIJRI_MONTHS[lang][h.m - 1]}`;
}

export type Occasion = "eidFitr" | "eidAdha" | "ramadan" | "friday";

/** A day worth its own greeting: the two Eids, Ramadan, then Fridays. Null on an ordinary day. */
export function occasionOf(day: Day): Occasion | null {
  const h = hijriOf(day);
  if (h?.m === 10 && h.d <= 3) return "eidFitr";
  if (h?.m === 12 && h.d >= 10 && h.d <= 13) return "eidAdha";
  if (h?.m === 9) return "ramadan";
  return weekday(day) === 5 ? "friday" : null;
}

