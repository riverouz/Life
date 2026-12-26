import { addDays, dateFormat, todayIn, type Day } from "./dates";

// Pure mapping from Health Connect records (as the Capacitor health plugin returns
// them) to Life's own entries. No plugin, no database: everything here is tested.

export interface HcSleep {
  startDate: string;
  endDate: string;
  /** Session length in minutes. */
  value: number;
  stages?: { stage: string; durationMinutes: number }[];
}

export interface HcWorkout {
  workoutType: string;
  /** Seconds. */
  duration: number;
  startDate: string;
  endDate: string;
  platformId?: string;
}

export interface HcValue {
  value: number;
  startDate: string;
  endDate?: string;
}

export const dayOf = (iso: string, tz: string): Day => todayIn(tz, new Date(iso));

/** Local clock time as fractional hours (13.5 = 1:30 PM). */
export function hourOf(iso: string, tz: string): number {
  const parts = dateFormat("en-GB", { timeZone: tz, hour: "numeric", minute: "numeric", hourCycle: "h23" }).formatToParts(
    new Date(iso),
  );
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value ?? 0);
  return get("hour") + get("minute") / 60;
}

// Sleep ---------------------------------------------------------------------------

/** A night belongs to the day it ended on. A short sleep ending after 3 PM is a nap. */
export const NIGHT_ENDS_BEFORE_HOUR = 15;
/** Three hours or more is a night however late it ends: 4 AM to 3:30 PM still counts. */
const LONG_SLEEP_MIN = 180;
/** ...unless it ends in the evening, which is the next night's business. */
const LONG_SLEEP_ENDS_BEFORE_HOUR = 20;

/**
 * Hours asleep per day. Awake stages don't count; with no stage data the whole
 * session does. Two sessions ending the same morning (woke at 4, slept again) add up.
 * Rounded to a quarter hour, like a person would say it.
 */
export function sleepByDay(sessions: HcSleep[], tz: string): Map<Day, number> {
  const minutes = new Map<Day, number>();
  for (const s of sessions) {
    const endHour = hourOf(s.endDate, tz);
    const long = s.value >= LONG_SLEEP_MIN;
    if (endHour >= (long ? LONG_SLEEP_ENDS_BEFORE_HOUR : NIGHT_ENDS_BEFORE_HOUR)) continue;
    const awake = (s.stages ?? []).filter((x) => x.stage === "awake" || x.stage === "inBed").reduce((a, x) => a + x.durationMinutes, 0);
    const asleep = Math.max(0, s.value - awake);
    if (asleep < 30) continue;
    const day = dayOf(s.endDate, tz);
    minutes.set(day, (minutes.get(day) ?? 0) + asleep);
  }
  const out = new Map<Day, number>();
  for (const [day, m] of minutes) out.set(day, Math.min(24, Math.round((m / 60) * 4) / 4));
  return out;
}

// Workouts ------------------------------------------------------------------------

export interface WatchMachine {
  name: string;
  emoji: string;
}

const TREADMILL = { name: "Treadmill", emoji: "🏃" };
const BIKE = { name: "Exercise bike", emoji: "🚴" };
const WALK = { name: "Walk", emoji: "🚶" };
const GYM = { name: "Gym session", emoji: "🏋️" };

/**
 * Where a watch workout lands in the gym. Indoor kit reuses the names of the
 * one-tap machine suggestions, so a treadmill run joins the Treadmill you added.
 */
const BY_TYPE: Record<string, WatchMachine> = {
  runningTreadmill: TREADMILL,
  bikingStationary: BIKE,
  elliptical: { name: "Elliptical", emoji: "⛷️" },
  rowingMachine: { name: "Rowing machine", emoji: "🚣" },
  rowing: { name: "Rowing machine", emoji: "🚣" },
  walking: WALK,
  hiking: WALK,
  running: { name: "Run", emoji: "🏃" },
  cycling: { name: "Bike ride", emoji: "🚴" },
  swimming: { name: "Swim", emoji: "🏊" },
  swimmingPool: { name: "Swim", emoji: "🏊" },
  swimmingOpenWater: { name: "Swim", emoji: "🏊" },
  strengthTraining: GYM,
  traditionalStrengthTraining: GYM,
  functionalStrengthTraining: GYM,
  weightlifting: GYM,
  calisthenics: GYM,
  crossTraining: GYM,
  highIntensityIntervalTraining: GYM,
  stairClimbingMachine: { name: "Stair climber", emoji: "🪜" },
  yoga: { name: "Stretching", emoji: "🧘" },
  stretching: { name: "Stretching", emoji: "🧘" },
  pilates: { name: "Stretching", emoji: "🧘" },
};

export const WATCH_OTHER: WatchMachine = { name: "Watch workout", emoji: "⌚" };

export function machineFor(workoutType: string): WatchMachine {
  return BY_TYPE[workoutType] ?? WATCH_OTHER;
}

/** Shorter than this and it's the watch noticing you walked to the kitchen. */
export const MIN_WORKOUT_S = 2 * 60;

export interface WatchSet {
  /** Stable source key: the same workout always maps to the same set. */
  sourceKey: string;
  day: Day;
  at: string;
  minutes: number;
  machine: WatchMachine;
}

export function watchSets(workouts: HcWorkout[], tz: string): WatchSet[] {
  return workouts
    .filter((w) => w.duration >= MIN_WORKOUT_S)
    .map((w) => ({
      sourceKey: w.platformId || `${w.workoutType}|${w.startDate}`,
      day: dayOf(w.startDate, tz),
      at: new Date(w.startDate).toISOString(),
      minutes: Math.min(600, Math.round(w.duration / 60)),
      machine: machineFor(w.workoutType),
    }));
}

// The after-pill walk -------------------------------------------------------------

export const WALK_WINDOW_H = 4;
export const WALK_MIN_S = 4 * 60;
/** About five minutes of walking. A desk hour with trips to the kitchen stays well under. */
export const WALK_STEPS_IN_AN_HOUR = 600;

/**
 * Days the watch saw a walk soon after the habit's time: a walking workout that
 * started in the window, or an hour in the window with a real burst of steps.
 */
export function walkDays(workouts: HcWorkout[], hourlySteps: HcValue[], tz: string, remindAt: string): Set<Day> {
  const [h, m] = remindAt.split(":").map(Number);
  const from = h + (m || 0) / 60;
  const inWindow = (iso: string) => {
    const x = hourOf(iso, tz);
    return x >= from && x < from + WALK_WINDOW_H;
  };
  const days = new Set<Day>();
  for (const w of workouts) {
    if ((w.workoutType === "walking" || w.workoutType === "hiking") && w.duration >= WALK_MIN_S && inWindow(w.startDate)) {
      days.add(dayOf(w.startDate, tz));
    }
  }
  for (const s of hourlySteps) {
    if (s.value >= WALK_STEPS_IN_AN_HOUR && inWindow(s.startDate)) days.add(dayOf(s.startDate, tz));
  }
  return days;
}

// Steps, resting heart rate, weight -------------------------------------------------

/** Daily buckets → steps per day. */
export function stepsByDay(buckets: HcValue[], tz: string): Map<Day, number> {
  const out = new Map<Day, number>();
  for (const b of buckets) {
    if (!(b.value > 0)) continue;
    const day = dayOf(b.startDate, tz);
    out.set(day, (out.get(day) ?? 0) + Math.round(b.value));
  }
  return out;
}

/** Average resting heart rate per day, whole beats. */
export function restingByDay(samples: HcValue[], tz: string): Map<Day, number> {
  const acc = new Map<Day, { sum: number; n: number }>();
  for (const s of samples) {
    if (!(s.value >= 25 && s.value <= 200)) continue;
    const day = dayOf(s.startDate, tz);
    const a = acc.get(day) ?? { sum: 0, n: 0 };
    a.sum += s.value;
    a.n++;
    acc.set(day, a);
  }
  return new Map([...acc].map(([d, a]) => [d, Math.round(a.sum / a.n)]));
}

/** The last weigh-in of each day, to 0.1 kg. */
export function weightByDay(samples: HcValue[], tz: string): Map<Day, number> {
  const sorted = [...samples].sort((a, b) => (a.startDate < b.startDate ? -1 : 1));
  const out = new Map<Day, number>();
  for (const s of sorted) {
    if (!(s.value >= 20 && s.value <= 400)) continue;
    out.set(dayOf(s.startDate, tz), Math.round(s.value * 10) / 10);
  }
  return out;
}

// Standing, wake-up and bedtime ------------------------------------------------------

/**
 * Samsung doesn't share its stand hours, so an hour counts as "stood up" when the
 * watch saw a short walk in it: about a minute of steps. A desk hour stays under.
 */
export const STAND_STEPS_IN_AN_HOUR = 120;

/** Hours per day with real movement in them. */
export function standHoursByDay(hourly: HcValue[], tz: string): Map<Day, number> {
  const out = new Map<Day, number>();
  const seen = new Set<string>();
  for (const s of hourly) {
    if (!(s.value >= STAND_STEPS_IN_AN_HOUR)) continue;
    const day = dayOf(s.startDate, tz);
    const key = `${day}@${Math.floor(hourOf(s.startDate, tz))}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.set(day, (out.get(day) ?? 0) + 1);
  }
  return out;
}

export interface Night {
  /** The day the night ended on (the morning you woke). */
  wakeDay: Day;
  /** When you woke, as "HH:MM". */
  wake: string;
  /** The evening the night started (a 1 AM start still belongs to the evening before). */
  bedDay: Day;
  /** Minutes after midnight of bedDay you fell asleep; past midnight runs over 1440. */
  bedMin: number;
  /** Minutes of deep sleep, when the watch tells stages apart. */
  deep: number | null;
  /** Minutes of REM sleep, when staged. */
  rem?: number | null;
  /** Minutes of light sleep, when staged. */
  light?: number | null;
  /** Minutes awake during the sleep session, when staged. */
  awakeMin?: number | null;
  /** Sleep efficiency percent (asleep / total session). */
  efficiency?: number | null;
}

const hhmm = (x: number) => {
  const m = Math.round(x * 60) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
};

/** One entry per morning: woke at the end of the last night session, slept at the start of the first. */
export function nights(sessions: HcSleep[], tz: string): Night[] {
  const by = new Map<Day, HcSleep[]>();
  for (const s of sessions) {
    const endHour = hourOf(s.endDate, tz);
    const long = s.value >= LONG_SLEEP_MIN;
    if (endHour >= (long ? LONG_SLEEP_ENDS_BEFORE_HOUR : NIGHT_ENDS_BEFORE_HOUR)) continue;
    if (s.value < 30) continue;
    const day = dayOf(s.endDate, tz);
    by.set(day, [...(by.get(day) ?? []), s]);
  }
  const out: Night[] = [];
  for (const [wakeDay, list] of by) {
    const first = list.reduce((a, b) => (Date.parse(b.startDate) < Date.parse(a.startDate) ? b : a));
    const last = list.reduce((a, b) => (Date.parse(b.endDate) > Date.parse(a.endDate) ? b : a));
    const startH = hourOf(first.startDate, tz);
    const startDay = dayOf(first.startDate, tz);
    // Daytime shift / Ramadan sleep starting 12:00–17:59 ending same evening belongs to wakeDay.
    const sameDayRest = startDay === wakeDay && startH >= 12 && startH < 18;
    const bedDay = sameDayRest ? startDay : startH < 12 ? addDays(startDay, -1) : startDay;
    const bedMin = Math.round((!sameDayRest && startH < 12 ? startH + 24 : startH) * 60);
    const staged = list.some((s) => s.stages?.length);
    const allStages = list.flatMap((s) => s.stages ?? []);
    const sumStage = (names: string[]) => allStages.filter((x) => names.includes(x.stage)).reduce((a, x) => a + x.durationMinutes, 0);
    const deep = staged ? sumStage(["deep"]) : null;
    const rem = staged ? sumStage(["rem"]) : null;
    const light = staged ? sumStage(["light"]) : null;
    const awakeMin = staged ? sumStage(["awake", "inBed"]) : null;
    const totalMin = list.reduce((a, s) => a + s.value, 0);
    const efficiency = staged && totalMin > 0 ? Math.max(0, Math.min(100, Math.round(((totalMin - (awakeMin ?? 0)) / totalMin) * 100))) : null;
    out.push({ wakeDay, wake: hhmm(hourOf(last.endDate, tz)), bedDay, bedMin, deep, rem, light, awakeMin, efficiency });
  }
  return out.sort((a, b) => (a.wakeDay < b.wakeDay ? -1 : 1));
}

/** Woke within `slack` minutes either side of the target time. */
export function wokeOnTime(wake: string, target: string, slack = 30): boolean {
  const m = (x: string) => Number(x.slice(0, 2)) * 60 + Number(x.slice(3, 5));
  let d = Math.abs(m(wake) - m(target));
  if (d > 720) d = 1440 - d;
  return d <= slack;
}

/** Fell asleep no later than `slack` minutes after the target bedtime. */
export function inBedOnTime(bedMin: number, target: string, slack = 15): boolean {
  let t = Number(target.slice(0, 2)) * 60 + Number(target.slice(3, 5));
  if (t < 12 * 60) t += 1440; // a 00:30 bedtime is after midnight
  return bedMin <= t + slack;
}

/** Days with a proper walk at any time: a walking workout of `minMin` minutes, or an hour with a long burst of steps. */
export function walkDaysAnyTime(workouts: HcWorkout[], hourlySteps: HcValue[], tz: string, minMin = 10): Set<Day> {
  const days = new Set<Day>();
  for (const w of workouts)
    if ((w.workoutType === "walking" || w.workoutType === "hiking") && w.duration >= minMin * 60) days.add(dayOf(w.startDate, tz));
  // Roughly 100 steps a minute: a 10-minute walk is about a thousand.
  for (const s of hourlySteps) if (s.value >= minMin * 100) days.add(dayOf(s.startDate, tz));
  return days;
}

// Distance, blood oxygen, body fat (Android build 11 and later) ------------------------

/** Daily distance buckets (meters) → km per day, one decimal. */
export function kmByDay(buckets: HcValue[], tz: string): Map<Day, number> {
  const m = stepsByDay(buckets, tz);
  return new Map([...m].map(([d, meters]) => [d, Math.round(meters / 100) / 10]));
}

/**
 * Average blood oxygen per night, given to the morning it ends on. Readings from the
 * evening (after 6 PM) belong to the next morning; daytime spot checks are left out.
 */
export function oxygenByMorning(samples: HcValue[], tz: string): Map<Day, number> {
  const acc = new Map<Day, { sum: number; n: number }>();
  for (const s of samples) {
    if (!(s.value >= 70 && s.value <= 100)) continue;
    const h = hourOf(s.startDate, tz);
    if (h >= 12 && h < 18) continue;
    const day = h >= 18 ? addDays(dayOf(s.startDate, tz), 1) : dayOf(s.startDate, tz);
    const a = acc.get(day) ?? { sum: 0, n: 0 };
    a.sum += s.value;
    a.n++;
    acc.set(day, a);
  }
  return new Map([...acc].map(([d, a]) => [d, Math.round(a.sum / a.n)]));
}

/** The last body-fat reading of each day, as a percent to 0.1. */
export function fatByDay(samples: HcValue[], tz: string): Map<Day, number> {
  const sorted = [...samples].sort((a, b) => (a.startDate < b.startDate ? -1 : 1));
  const out = new Map<Day, number>();
  for (const s of sorted) {
    if (!(s.value >= 3 && s.value <= 70)) continue;
    out.set(dayOf(s.startDate, tz), Math.round(s.value * 10) / 10);
  }
  return out;
}

// Merging with what the person typed ------------------------------------------------

/** What was imported for a day last time. Kept on this phone only. */
export interface Imported {
  sleep?: number;
  weight?: number;
  walk?: boolean;
  steps?: number;
  resting?: number;
  /** Hours with movement, and what the stand counter was set to from them. */
  standHours?: number;
  /** "HH:MM" you woke, from the watch. */
  wake?: string;
  /** When you fell asleep the evening before: minutes after that evening's midnight, over 1440 once past it. */
  bed?: number;
  /** Deep sleep minutes for the night that ended this morning. */
  deep?: number;
  /** REM / light / awake minutes and sleep efficiency % (when staged). */
  rem?: number;
  light?: number;
  awakeMin?: number;
  efficiency?: number;
  /** The weekly challenge was ticked from the watch (so an untick stays). */
  chal?: boolean;
  /** Distance walked, km. */
  km?: number;
  /** Average blood oxygen overnight, percent. */
  spo2?: number;
  /** Body fat from a smart scale or the watch, percent. */
  fat?: number;
}

/**
 * Whether the watch may write a value. Yes when the day is empty, or when the
 * entry is still exactly what the watch put there. Never over a value you typed,
 * and never back after you cleared the watch's value.
 */
export function mayWrite(current: number | null | undefined, lastImported: number | undefined): boolean {
  if (current == null) return lastImported == null;
  return lastImported != null && current === lastImported;
}

/** First import looks back 30 days (Health Connect's default limit); later ones overlap by 3. */
export function importFrom(today: Day, lastSyncDay: Day | null): Day {
  const floor = addDays(today, -29);
  if (!lastSyncDay) return floor;
  const from = addDays(lastSyncDay, -3);
  return from < floor ? floor : from;
}

/** A stable UUID for an imported record, so re-imports update instead of duplicating. */
export async function uuidFor(key: string): Promise<string> {
  const bytes = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`life-health:${key}`))).slice(0, 16);
  bytes[6] = (bytes[6] & 0x0f) | 0x80; // version 8: custom
  bytes[8] = (bytes[8] & 0x3f) | 0x80; // RFC 4122 variant
  const hex = [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}
