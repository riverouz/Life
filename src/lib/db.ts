import Dexie, { type Table } from "dexie";
import type { Day } from "./dates";

// Local (IndexedDB) copy of everything. The UI only ever reads from here.
// `dirty: 1` = changed on this device and not pushed to Supabase yet.
// (IndexedDB can't index booleans, hence 0 | 1.)

type Dirty = 0 | 1;

export type WaterUnit = "glass" | "bottle";
export type HabitKind = "habit" | "supplement";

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
  /** Which optional cards Today shows. */
  showMood: boolean;
  showSleep: boolean;
  showMeals: boolean;
  /** The one-sentence box on Today. */
  showNotes: boolean;
  /** Phone pings at each habit's time. Today still shows what's due when this is off. */
  remindersEnabled: boolean;
  /** How many workout days count as a full week, when no days are named. */
  workoutGoalDays: number;
  /** Digits 0–6, Sunday = 0. Empty until you name the gym days. */
  gymDays: string;
  /** The weekly waist box on the weigh-in. */
  showWaist: boolean;
  /** Minutes between stand-up pings. 0 is off. */
  standEveryMin: number;
  /** First day of a pause. Empty when you are not away. */
  awayFrom: Day | null;
  /** The day you are back. That day counts again. */
  awayUntil: Day | null;
  showStands: boolean;
  /** How many times standing up counts as enough for a desk day. */
  standGoal: number;
  timezone: string;
  /** "en" or "ar". Arabic turns the whole app right to left. */
  language: "en" | "ar";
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
  /** "HH:MM", or missing when this habit has no ping. */
  remindAt?: string | null;
  frequency?: "daily" | "interval" | "days";
  everyN?: number;
  /** Digits 0–6, Sunday = 0. Used when frequency is "days". */
  days?: string;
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

export interface StandLog {
  day: Day;
  count: number;
  goal: number;
  updatedAt: string;
  dirty: Dirty;
}

export interface WaistLog {
  day: Day;
  cm: number;
  deleted: boolean;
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

export type Mood = 1 | 2 | 3 | 4 | 5;

export interface MoodLog {
  day: Day;
  mood: Mood | null; // null = cleared
  updatedAt: string;
  dirty: Dirty;
}

export type MealSlot = "breakfast" | "lunch" | "dinner";
export type MealQuality = "healthy" | "ok" | "bad";

export interface MealLog {
  key: string; // `${day}|${slot}`
  day: Day;
  slot: MealSlot;
  quality: MealQuality | null; // null = cleared
  updatedAt: string;
  dirty: Dirty;
}

/** Sleep for the night that ended on the morning of `day`. */
export interface SleepLog {
  day: Day;
  hours: number | null; // null = cleared
  updatedAt: string;
  dirty: Dirty;
}

export type MachineKind = "strength" | "cardio";

/** A machine (or dumbbells, or bodyweight move) in the home gym. */
export interface Machine {
  id: string;
  name: string;
  emoji: string;
  kind: MachineKind;
  sortOrder: number;
  archived: boolean;
  updatedAt: string;
  dirty: Dirty;
}

/** One set. A "workout" is simply every set logged on a day. */
export interface WorkoutSet {
  id: string;
  day: Day;
  machineId: string;
  at: string; // when it was logged, for ordering
  reps: number | null; // strength
  weightKg: number | null; // strength; 0 = bodyweight
  minutes: number | null; // cardio
  deleted: boolean;
  updatedAt: string;
  dirty: Dirty;
}

/** One sentence for a calendar day. */
export interface DayNote {
  day: Day;
  body: string;
  updatedAt: string;
  dirty: Dirty;
}

/**
 * Everything newer than the core book lives here: one table, one shape, one sync.
 * `kind` says what it is ("measure", "journal", "drink", "craving", "prefs"…) and
 * `data` is the kind's own little record. Delete by flag so deletes sync.
 */
export interface Entry {
  id: string;
  kind: string;
  /** The calendar day it belongs to, when it has one. */
  day: Day | null;
  data: Record<string, unknown>;
  deleted: boolean;
  updatedAt: string;
  dirty: Dirty;
}

/** A photo kept on this device (never synced; the JSON backup carries it as base64). */
export interface Photo {
  id: string;
  /** "progress" | "meal" */
  kind: string;
  day: Day;
  /** "front" | "side" | "back" for progress; the meal slot for meals. */
  tag: string;
  blob: Blob;
  at: string;
  /** A meal that also goes under the lid for the other one: waiting to be sent, or already there. */
  plate?: "send" | "sent";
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
  waists: Table<WaistLog, string>;
  moods: Table<MoodLog, string>;
  meals: Table<MealLog, string>;
  sleep: Table<SleepLog, string>;
  machines: Table<Machine, string>;
  sets: Table<WorkoutSet, string>;
  notes: Table<DayNote, string>;
  stands: Table<StandLog, string>;
  entries: Table<Entry, string>;
  photos: Table<Photo, string>;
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
  // v2: mood, meals, sleep. Existing data is untouched; settings gain the new toggles.
  db.version(2)
    .stores({
      moods: "day, dirty",
      meals: "key, day, dirty",
      sleep: "day, dirty",
    })
    .upgrade((tx) =>
      tx
        .table("settings")
        .toCollection()
        .modify((s: Partial<Settings>) => {
          s.showMood ??= true;
          s.showSleep ??= true;
          s.showMeals ??= true;
          s.showNotes ??= true;
        }),
    );
  // v3: workout log.
  db.version(3).stores({
    machines: "id, dirty",
    sets: "id, day, machineId, dirty",
  });
  db.version(4)
    .stores({ notes: "day, dirty" })
    .upgrade((tx) =>
      tx
        .table("settings")
        .toCollection()
        .modify((s: Partial<Settings>) => {
          s.workoutGoalDays ??= 3;
          s.showNotes ??= true;
        }),
    );
  db.version(5).stores({ stands: "day, dirty" });
  db.version(6).stores({ waists: "day, dirty" });
  db.version(7).stores({ entries: "id, kind, day, dirty", photos: "id, kind, day" });
  return db;
}

export const db = createDB();

export const logKey = (habitId: string, day: Day) => `${habitId}|${day}`;
export const mealKey = (day: Day, slot: MealSlot) => `${day}|${slot}`;

export const MEAL_SLOTS: MealSlot[] = ["breakfast", "lunch", "dinner"];
