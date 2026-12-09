import type { Pace, Warning } from "./rules";

export type HabitSlug = "water" | "walk";

export type Profile = {
  preferredName: string;
  heightCm: number | null;
  startWeightKg: number | null;
  startWeightOn: string | null;
  goalWeightKg: number | null;
  weddingOn: string | null;
  deskHours: number | null;
  fuelOn: boolean;
  mealsOn: boolean;
  sleepOn: boolean;
  gymOn: boolean;
};

export type WeekDay = {
  day: string;
  weekday: string;
  dateLabel: string;
  water: boolean;
  walk: boolean;
  isToday: boolean;
  isFuture: boolean;
};

export type WeightPoint = {
  day: string;
  kg: number;
  source: "start" | "log";
};

export type LifeState = {
  day: string;
  planStart: string;
  planStartLabel: string;
  weekNumber: number | null;
  weekStart: string;
  weekLabel: string;
  weekPrev: string | null;
  weekNext: string | null;
  streak: number;
  todayDone: boolean;
  warning: Warning;
  suggestFuel: boolean;
  viewer: { name: string; stage: "production" | "preview" };
  profile: Profile;
  habits: Array<{ slug: HabitSlug; title: string; detail: string; done: boolean }>;
  glance: WeekDay[];
  week: WeekDay[];
  countdown: { days: number; weddingOn: string } | null;
  pace: Pace | null;
  atGoal: boolean;
  goalSet: boolean;
  weights: Array<{ day: string; kg: number }>;
  latestWeight: { day: string; kg: number } | null;
  chart: WeightPoint[];
  fuel: { protein: boolean; creatine: boolean; swapDone: boolean; swap: string };
  sleep: {
    hours: number | null;
    screensDown: boolean;
    lightsLow: boolean;
    bedtimeKept: boolean;
    note: string;
  };
  machines: Array<{ id: string; name: string; note: string }>;
  workouts: Array<{ id: string; day: string; label: string; minutes: number; note: string }>;
  journal: string;
};
