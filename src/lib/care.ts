import { minutesOf, shiftTime, type Prefs } from "./prefs";

// Pure rules behind the Care tab: sleep, caffeine, fasting, stretching, grooming.

/** 0–100 for a night. 7–9 h is full marks; short nights fall off fast, very long ones a little. */
export function sleepScore(hours: number): number {
  if (!(hours > 0)) return 0;
  if (hours >= 7 && hours <= 9) return 100;
  if (hours < 7) return Math.max(0, Math.round(100 - (7 - hours) * 22));
  return Math.max(40, Math.round(100 - (hours - 9) * 15));
}

export interface SleepWeek {
  avg: number;
  score: number;
  /** Hours short of 7.5 a night, summed over the nights logged. */
  debt: number;
  nights: number;
}

/** A few nights together: the average, a score that also punishes ragged nights, and the debt. */
export function sleepWeek(hours: readonly number[]): SleepWeek | null {
  const nights = hours.filter((h) => h > 0);
  if (!nights.length) return null;
  const avg = nights.reduce((a, b) => a + b, 0) / nights.length;
  const spread = Math.sqrt(nights.reduce((a, h) => a + (h - avg) ** 2, 0) / nights.length);
  const base = nights.reduce((a, h) => a + sleepScore(h), 0) / nights.length;
  const score = Math.max(0, Math.round(base - Math.min(20, spread * 8)));
  const debt = Math.round(nights.reduce((a, h) => a + Math.max(0, 7.5 - h), 0) * 10) / 10;
  return { avg: Math.round(avg * 10) / 10, score, debt, nights: nights.length };
}

/** Bedtime moves earlier as the wedding nears, so the last nights are the longest. */
export function bedtimeFor(prefs: Pick<Prefs, "bedtime">, left: number): string {
  if (left < 0) return prefs.bedtime;
  if (left <= 1) return shiftTime(prefs.bedtime, -60);
  if (left <= 7) return shiftTime(prefs.bedtime, -30);
  if (left <= 14) return shiftTime(prefs.bedtime, -15);
  return prefs.bedtime;
}

export interface WindDown {
  bedtime: string;
  phoneAway: string;
  /** Minutes until the phone should be away (negative once past). */
  untilPhone: number;
  untilBed: number;
}

/** Where the evening stands: when the phone goes away and when you're in bed. `nowMin` is minutes since midnight. */
export function windDown(prefs: Pick<Prefs, "bedtime" | "screenOffMin">, left: number, nowMin: number): WindDown {
  const bedtime = bedtimeFor(prefs, left);
  const phoneAway = shiftTime(bedtime, -prefs.screenOffMin);
  const norm = (target: string) => {
    let d = minutesOf(target) - nowMin;
    if (d < -12 * 60) d += 1440; // a bedtime just after midnight is still "tonight"
    if (d > 12 * 60) d -= 1440;
    return d;
  };
  return { bedtime, phoneAway, untilPhone: norm(phoneAway), untilBed: norm(bedtime) };
}

// Caffeine ---------------------------------------------------------------------

export const DRINKS = ["tea", "coffee", "energy", "other"] as const;
export type Drink = (typeof DRINKS)[number];
export const DRINK_EMOJI: Record<Drink, string> = { tea: "🍵", coffee: "☕", energy: "⚡", other: "🥤" };
const CAFFEINE_MG: Record<Drink, number> = { tea: 40, coffee: 95, energy: 80, other: 0 };

export const caffeineMg = (drinks: readonly Drink[]) => drinks.reduce((a, d) => a + CAFFEINE_MG[d], 0);

/** True from the cutoff time until the small hours, when another cup will cost you sleep. */
export function pastCutoff(cutoff: string, nowMin: number): boolean {
  return nowMin >= minutesOf(cutoff);
}

// Fasting windows ----------------------------------------------------------------

export type FastState = { eating: boolean; /** minutes until the window flips */ minutes: number };

/** Eating window of 24 − fasting hours, starting at `start`. */
export function fastingState(window: Prefs["fasting"]["window"], start: string, nowMin: number): FastState {
  const eat = (24 - Number(window.split(":")[0])) * 60;
  const from = minutesOf(start);
  const since = (((nowMin - from) % 1440) + 1440) % 1440;
  return since < eat ? { eating: true, minutes: eat - since } : { eating: false, minutes: 1440 - since };
}

// Stretching ----------------------------------------------------------------------

export const STRETCHES = [
  { id: "neck", emoji: "🙆", secs: 30 },
  { id: "shoulders", emoji: "🤷", secs: 30 },
  { id: "chest", emoji: "🧎", secs: 30 },
  { id: "back", emoji: "🐈", secs: 40 },
  { id: "hips", emoji: "🦵", secs: 40 },
  { id: "wrists", emoji: "🤲", secs: 30 },
] as const;
export type StretchId = (typeof STRETCHES)[number]["id"];

// Grooming ------------------------------------------------------------------------

/** What to do and how many days before the wedding it is best done. */
export const GROOM_STEPS = [
  { id: "haircut", emoji: "💈", daysBefore: 3 },
  { id: "beard", emoji: "🧔", daysBefore: 2 },
  { id: "skin", emoji: "🧴", daysBefore: 7 },
  { id: "teeth", emoji: "🦷", daysBefore: 14 },
  { id: "nails", emoji: "💅", daysBefore: 1 },
  { id: "suit", emoji: "🤵", daysBefore: 3 },
  { id: "shoes", emoji: "👞", daysBefore: 2 },
  { id: "scent", emoji: "🧼", daysBefore: 0 },
] as const;
export type GroomId = (typeof GROOM_STEPS)[number]["id"];

/** Steps whose time has come (or passed) that you haven't ticked and haven't switched off. */
export function groomDue(left: number, done: ReadonlySet<string>, off: readonly string[]) {
  return GROOM_STEPS.filter((s) => !off.includes(s.id) && left <= s.daysBefore && !done.has(s.id));
}

/** Minutes since local midnight in a time zone. */
export function nowMinIn(tz: string, at: Date = new Date()): number {
  const parts = new Intl.DateTimeFormat("en-GB", { hour: "numeric", minute: "numeric", hourCycle: "h23", timeZone: tz }).formatToParts(at);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);
  return get("hour") * 60 + get("minute");
}

/**
 * Mood on days after a full night (7 h or more) against days after a short one.
 * Sleep is logged on the morning it ends, so it lines up with that day's mood.
 * Needs at least three of each before it says anything.
 */
export function sleepMoodLink(
  sleep: ReadonlyMap<string, number>,
  moods: ReadonlyMap<string, number>,
): { full: number; short: number; diff: number } | null {
  const full: number[] = [];
  const short: number[] = [];
  for (const [day, h] of sleep) {
    const m = moods.get(day);
    if (m == null || !(h > 0)) continue;
    (h >= 7 ? full : short).push(m);
  }
  if (full.length < 3 || short.length < 3) return null;
  const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
  const f = Math.round(avg(full) * 10) / 10;
  const s = Math.round(avg(short) * 10) / 10;
  return { full: f, short: s, diff: Math.round((f - s) * 10) / 10 };
}

/**
 * Whether a water reminder may go out now (minutes since midnight). Daytime normally;
 * in Ramadan only between iftar and suhoor, never while fasting.
 */
export function waterWindowOpen(prefs: Pick<Prefs, "ramadan" | "iftar" | "suhoor">, nowMin: number): boolean {
  if (!prefs.ramadan) return nowMin >= 9 * 60 && nowMin <= 21 * 60;
  const iftar = minutesOf(prefs.iftar);
  const suhoor = minutesOf(prefs.suhoor);
  // After iftar (a little time to eat first) until shortly before suhoor ends.
  const from = iftar + 30;
  const to = suhoor - 15;
  return from <= to ? nowMin >= from && nowMin <= to : nowMin >= from || nowMin <= to;
}

/** Past bedtime (by more than 20 minutes) and still before about 4 AM: time for a gentle nudge. */
export function pastBedtime(bedtime: string, nowMin: number): boolean {
  const bed = minutesOf(bedtime);
  const late = (nowMin - bed + 1440) % 1440; // minutes since bedtime, wrapping midnight
  const toFour = (4 * 60 - bed + 1440) % 1440; // bedtime to 4 AM
  return late >= 20 && late <= toFour;
}

/**
 * Three days in a row logged as rough or low (1–2 of 5). Today counts if logged;
 * if not, the run is read from yesterday back, so a fresh morning doesn't hide it.
 */
export function heavyStretch(moods: ReadonlyMap<string, number>, today: string, add: (d: string, n: number) => string, days = 3): boolean {
  const start = moods.has(today) ? today : add(today, -1);
  for (let i = 0; i < days; i++) {
    const m = moods.get(add(start, -i));
    if (m == null || m > 2) return false;
  }
  return true;
}
