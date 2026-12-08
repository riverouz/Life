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
