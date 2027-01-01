import { dateFormat } from "./dates";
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
function earlierBed(bedtime: string, left: number): string {
  if (left < 0) return bedtime;
  if (left <= 1) return shiftTime(bedtime, -60);
  if (left <= 7) return shiftTime(bedtime, -30);
  if (left <= 14) return shiftTime(bedtime, -15);
  return bedtime;
}

/** In the final week the wedding-day body clock sets bedtime, when it knows the wedding-day wake. */
export function bedtimeFor(prefs: Pick<Prefs, "bedtime"> & Partial<Pick<Prefs, "wake" | "weddingWake" | "timeline">>, left: number): string {
  const clock = prefs.wake != null ? bodyClock({ bedtime: prefs.bedtime, wake: prefs.wake, weddingWake: prefs.weddingWake ?? "", timeline: prefs.timeline ?? [] }, left) : null;
  return clock?.bed ?? earlierBed(prefs.bedtime, left);
}

/** Wake-up for a day: the body clock's in the final week, else yours. */
export function wakeFor(prefs: Pick<Prefs, "bedtime" | "wake" | "weddingWake" | "timeline">, left: number): string {
  return bodyClock(prefs, left)?.wake ?? prefs.wake;
}

/* Wedding-day body clock ---------------------------------------------------------- */

export const CLOCK_DAYS = 7;
/** The night before the wedding aims for this much sleep. */
export const CLOCK_SLEEP_MIN = 8 * 60;

/** When you'll get up on the day: what you set, else 90 minutes before the first thing on the wedding timeline. */
export function weddingWakeOf(prefs: Pick<Prefs, "weddingWake" | "timeline">): string | null {
  if (prefs.weddingWake) return prefs.weddingWake;
  const first = prefs.timeline.map((x) => x.time).filter((x) => x >= "05:00").sort()[0];
  return first ? shiftTime(first, -90) : null;
}

/** Minutes from `from` to `to` the short way round the clock, -720..719. */
const gap = (to: string, from: string) => ((((minutesOf(to) - minutesOf(from) + 720) % 1440) + 1440) % 1440) - 720;
const round5 = (time: string) => shiftTime(time, Math.round(minutesOf(time) / 5) * 5 - minutesOf(time));
const toward = (from: string, to: string, f: number) => round5(shiftTime(from, Math.round(gap(to, from) * f)));

export interface BodyClock {
  /** Day of the seven, 1 to 7; 8 on the wedding day. */
  day: number;
  wake: string;
  bed: string;
  /** The wedding-day wake and the bedtime the night before. */
  target: { wake: string; bed: string };
  /** Your usual times already match the day, so it only holds them. */
  steady: boolean;
}

/**
 * The last seven days walk your wake and bed times toward the wedding day's, a
 * little each day, so the morning of the wedding feels like any other. Bedtime
 * never moves later than it would anyway: an early night is never the wrong call.
 */
export function bodyClock(prefs: Pick<Prefs, "bedtime" | "wake" | "weddingWake" | "timeline">, left: number): BodyClock | null {
  if (left < 0 || left > CLOCK_DAYS) return null;
  const tw = weddingWakeOf(prefs);
  if (!tw) return null;
  const tb = shiftTime(tw, -CLOCK_SLEEP_MIN);
  const f = (n: number) => Math.min(1, Math.max(0, (CLOCK_DAYS + 1 - n) / CLOCK_DAYS));
  const wake = left === 0 ? tw : toward(prefs.wake, tw, f(left));
  const shifted = toward(prefs.bedtime, tb, f(left - 1));
  const usual = earlierBed(prefs.bedtime, left);
  const bed = left === 0 ? usual : gap(shifted, usual) < 0 ? shifted : usual;
  return {
    day: CLOCK_DAYS + 1 - left,
    wake,
    bed,
    target: { wake: tw, bed: gap(tb, prefs.bedtime) < 0 ? tb : earlierBed(prefs.bedtime, 1) },
    steady: Math.abs(gap(tw, prefs.wake)) < 15 && Math.abs(gap(tb, prefs.bedtime)) < 15,
  };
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
  { id: "haircut", emoji: "💈", daysBefore: 6 },
  { id: "beard", emoji: "🧔", daysBefore: 2 },
  { id: "skin", emoji: "🧴", daysBefore: 7 },
  { id: "teeth", emoji: "🦷", daysBefore: 14 },
  { id: "nails", emoji: "💅", daysBefore: 1 },
  { id: "suit", emoji: "🤵", daysBefore: 3 },
  { id: "shoes", emoji: "👞", daysBefore: 2 },
  { id: "scent", emoji: "🧼", daysBefore: 0 },
] as const;
export type GroomId = (typeof GROOM_STEPS)[number]["id"];

/** The bride's countdown steps: no beard or suit, her own beauty and dress steps instead. */
export const BRIDE_STEPS = [
  { id: "teeth", emoji: "🦷", daysBefore: 14 },
  { id: "skin", emoji: "🧴", daysBefore: 7 },
  { id: "brows", emoji: "✨", daysBefore: 3 },
  { id: "dress", emoji: "👗", daysBefore: 3 },
  { id: "henna", emoji: "🌿", daysBefore: 2 },
  { id: "shoes", emoji: "👠", daysBefore: 2 },
  { id: "nails", emoji: "💅", daysBefore: 1 },
  { id: "hair", emoji: "💇‍♀️", daysBefore: 1 },
  { id: "scent", emoji: "🧼", daysBefore: 0 },
] as const;

/** The countdown steps for whoever keeps this phone. */
export function stepsFor(role: "groom" | "bride"): readonly { id: string; emoji: string; daysBefore: number }[] {
  return role === "bride" ? BRIDE_STEPS : GROOM_STEPS;
}

/** Steps whose time has come (or passed) that you haven't ticked and haven't switched off. */
export function groomDue(left: number, done: ReadonlySet<string>, off: readonly string[], role: "groom" | "bride" = "groom") {
  return stepsFor(role).filter((s) => !off.includes(s.id) && left <= s.daysBefore && !done.has(s.id));
}

/** Minutes since local midnight in a time zone. */
export function nowMinIn(tz: string, at: Date = new Date()): number {
  try {
    const parts = dateFormat("en-GB", { hour: "numeric", minute: "numeric", hourCycle: "h23", timeZone: tz }).formatToParts(at);
    const get = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);
    return get("hour") * 60 + get("minute");
  } catch {
    const safe = Number.isFinite(at.getTime()) ? at : new Date();
    return safe.getHours() * 60 + safe.getMinutes();
  }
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
