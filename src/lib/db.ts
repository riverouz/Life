import Dexie, { type Table } from "dexie";
import type { Day } from "./dates";

// Local (IndexedDB) copy of everything. The UI only ever reads from here.
// `dirty: 1` = changed on this device and not pushed to Supabase yet.
// (IndexedDB can't index booleans, hence 0 | 1.)

type Dirty = 0 | 1;

export type WaterUnit = "glass" | "bottle";
export type HabitKind = "habit" | "supplement";
/** daily = every day. interval = every `everyN` days from the start. days = only the weekdays in `days`. */
export type Frequency = "daily" | "interval" | "days";

export interface Settings {
  id: "me";
  weddingDate: Day;
  journeyStart: Day;
  heightCm: number;
  startWeightKg: number;
  goalWeightKg: number | null;
  waterGoal: number;
  waterUnit: WaterUnit;
  waterUnitMl: number;
  supplementsEnabled: boolean;
  /** Phone pings at each item's time. Today still shows what's due when this is off. */
  remindersEnabled: boolean;
  timezone: string;
  updatedAt: string;
  dirty: Dirty;
}

export interface Habit {
  id: string;
  name: string;
  emoji: string;
  kind: HabitKind;
  sortOrder: number;
  startDay: Day;
  archived: boolean;
  /** "HH:MM" in the user's timezone, or null when this item has no ping. */
  remindAt: string | null;
  frequency: Frequency;
  /** Used when frequency is "interval". 1 means every day. */
  everyN: number;
  /** Used when frequency is "days". Digits 0–6, Sunday = 0. */
  days: string;
  updatedAt: string;
  dirty: Dirty;
}

export interface HabitLog {
  key: string; // `${habitId}|${day}`
  habitId: string;
  day: Day;
  done: boolean;
  updatedAt: string;
  dirty: Dirty;
}

export interface WaterLog {
  day: Day;
  count: number;
  goal: number;
  updatedAt: string;
  dirty: Dirty;
}

export interface WeightLog {
  day: Day;
  weightKg: number;
  deleted: boolean;
  updatedAt: string;
  dirty: Dirty;
}

export interface Meta {
  key: string;
  value: string;
}

export type LifeDB = Dexie & {
  settings: Table<Settings, string>;
  habits: Table<Habit, string>;
  habitLogs: Table<HabitLog, string>;
  water: Table<WaterLog, string>;
  weights: Table<WeightLog, string>;
  meta: Table<Meta, string>;
};

export function createDB(name = "life"): LifeDB {
  const db = new Dexie(name) as LifeDB;
  db.version(1).stores({
    settings: "id, dirty",
    habits: "id, kind, dirty",
    habitLogs: "key, habitId, day, dirty",
    water: "day, dirty",
    weights: "day, dirty",
    meta: "key",
  });
  return db;
}

export const db = createDB();

export const logKey = (habitId: string, day: Day) => `${habitId}|${day}`;

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Old rows predate schedules. Fill the blanks without writing. */
export function normalizeHabit(h: Habit): Habit {
  const frequency: Frequency = h.frequency === "interval" || h.frequency === "days" ? h.frequency : "daily";
  const everyN = Number.isFinite(h.everyN) ? Math.min(30, Math.max(1, Math.round(h.everyN))) : 1;
  const days = typeof h.days === "string" && /^[0-6]{0,7}$/.test(h.days) ? [...new Set(h.days)].sort().join("") : "0123456";
  return {
    ...h,
    frequency,
    everyN,
    days,
    remindAt: typeof h.remindAt === "string" && TIME.test(h.remindAt) ? h.remindAt : null,
  };
}

export function normalizeSettings(s: Settings): Settings {
  return { ...s, remindersEnabled: s.remindersEnabled !== false };
}
