import {
  db,
  logKey,
  mealKey,
  type Habit,
  type HabitKind,
  type Machine,
  type MachineKind,
  type MealQuality,
  type MealSlot,
  type Mood,
  type Settings,
  type WorkoutSet,
} from "./db";
import { DEFAULT_TZ, todayIn, type Day } from "./dates";

// Every write: local first, mark dirty, poke the sync loop. Never awaits the network.

const EPOCH = "1969-12-31T00:00:00.000Z"; // seeds lose to anything on the server, older seeds included
const now = () => new Date().toISOString();

export const DIRTY_EVENT = "life:dirty";
export function poke() {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(DIRTY_EVENT));
}

export const SEED_IDS = {
  water: "00000000-0000-4000-8000-000000000001",
  walk: "00000000-0000-4000-8000-000000000002",
  whey: "00000000-0000-4000-8000-000000000003",
  creatine: "00000000-0000-4000-8000-000000000004",
} as const;

export const DEFAULT_SETTINGS: Omit<Settings, "journeyStart" | "updatedAt" | "dirty"> = {
  id: "me",
  weddingDate: "2027-03-27",
  heightCm: 170,
  startWeightKg: 70,
  goalWeightKg: null,
  waterGoal: 8,
  waterUnit: "glass",
  waterUnitMl: 250,
  supplementsEnabled: false,
  showMood: true,
  showSleep: true,
  showMeals: true,
  showNotes: true,
  remindersEnabled: true,
  workoutGoalDays: 3,
  gymDays: "",
  showWaist: true,
  standEveryMin: 0,
  awayFrom: null,
  awayUntil: null,
  showStands: true,
  standGoal: 8,
  timezone: DEFAULT_TZ,
  language: "en",
};

/** One-tap suggestions in "Add habit". */
export const HABIT_SUGGESTIONS: { name: string; emoji: string; kind: HabitKind; remindAt?: string }[] = [
  { name: "Healthy meal", emoji: "🥗", kind: "habit" },
  { name: "In bed by midnight", emoji: "🌙", kind: "habit" },
  { name: "10 minutes outside", emoji: "☀️", kind: "habit" },
  { name: "No sugary drinks", emoji: "🥤", kind: "habit" },
  { name: "8,000 steps", emoji: "👟", kind: "habit" },
  { name: "Read 10 pages", emoji: "📖", kind: "habit" },
];

/** One-tap supplements, each with a ping at a sensible time for it. */
export const SUPP_SUGGESTIONS: { name: string; emoji: string; kind: HabitKind; remindAt: string }[] = [
  { name: "Vitamin D", emoji: "☀️", kind: "supplement", remindAt: "09:00" },
  { name: "Omega 3", emoji: "🐟", kind: "supplement", remindAt: "13:00" },
  { name: "Multivitamin", emoji: "💊", kind: "supplement", remindAt: "09:00" },
  { name: "Magnesium", emoji: "🌙", kind: "supplement", remindAt: "21:30" },
  { name: "Creatine", emoji: "💪", kind: "supplement", remindAt: "09:00" },
  { name: "Whey protein", emoji: "🥤", kind: "supplement", remindAt: "13:00" },
];

/** First launch: two tiny habits, two (hidden) supplements, default settings. */
export async function ensureSeed(today: Day = todayIn()) {
  await db.transaction("rw", db.settings, db.habits, async () => {
    if (!(await db.settings.get("me"))) {
      await db.settings.put({ ...DEFAULT_SETTINGS, journeyStart: today, updatedAt: EPOCH, dirty: 1 });
    }
    if ((await db.habits.count()) === 0) {
      const seed = (id: string, name: string, emoji: string, kind: HabitKind, sortOrder: number, remindAt: string | null = null): Habit => ({
        id, name, emoji, kind, sortOrder, startDay: today, archived: false, remindAt, updatedAt: EPOCH, dirty: 1,
      });
      await db.habits.bulkPut([
        seed(SEED_IDS.water, "Finished my water bottle", "💧", "habit", 0),
        seed(SEED_IDS.walk, "5-minute walk", "🚶", "habit", 1),
        seed(SEED_IDS.whey, "Whey protein", "🥤", "supplement", 0),
        seed(SEED_IDS.creatine, "Creatine", "💪", "supplement", 1),
      ]);
    }
  });
}

/** Drop every local row, then put back a blank book. Used when the signed-in person changes. */
export async function clearLocalBook() {
  await Promise.all(db.tables.map((table) => table.clear()));
  await ensureSeed();
}

/**
 * Remember who this phone's book belongs to.
 * A different person gets a blank book before any sync, so the previous rows
 * are never uploaded to the new account.
 */
export async function claimDevice(userId: string) {
  const last = await db.meta.get("userId");
  if (last?.value && last.value !== userId) await clearLocalBook();
  await db.meta.put({ key: "userId", value: userId });
}

export async function setDayNote(day: Day, body: string) {
  const text = body.replace(/[\u0000-\u001F\u007F]/g, "").trim().slice(0, 280);
  await db.notes.put({ day, body: text, updatedAt: now(), dirty: 1 });
  poke();
}

export async function getSettings(): Promise<Settings> {
  const s = await db.settings.get("me");
  if (s) return s;
  await ensureSeed();
  return (await db.settings.get("me"))!;
}

export async function updateSettings(patch: Partial<Omit<Settings, "id" | "updatedAt" | "dirty">>) {
  const s = await getSettings();
  await db.settings.put({ ...s, ...patch, updatedAt: now(), dirty: 1 });
  poke();
}

// Habits ---------------------------------------------------------------------

export async function toggleHabit(habitId: string, day: Day): Promise<boolean> {
  const key = logKey(habitId, day);
  const done = await db.transaction("rw", db.habitLogs, async () => {
    const done = !(await db.habitLogs.get(key))?.done;
    await db.habitLogs.put({ key, habitId, day, done, updatedAt: now(), dirty: 1 });
    return done;
  });
  poke();
  return done;
}

export async function addHabit(
  input: {
    name: string;
    emoji: string;
    kind: HabitKind;
    remindAt?: string | null;
    frequency?: Habit["frequency"];
    everyN?: number;
    days?: string;
  },
  today: Day = todayIn(),
) {
  const siblings = await db.habits.where("kind").equals(input.kind).toArray();
  const habit: Habit = {
    id: crypto.randomUUID(),
    name: input.name.trim().slice(0, 80),
    emoji: input.emoji || "✅",
    kind: input.kind,
    sortOrder: siblings.reduce((m, h) => Math.max(m, h.sortOrder + 1), 0),
    startDay: today,
    archived: false,
    remindAt: input.remindAt ?? null,
    frequency: input.frequency ?? "daily",
    everyN: input.everyN ?? 1,
    days: input.days ?? "0123456",
    updatedAt: now(),
    dirty: 1,
  };
  await db.habits.put(habit);
  poke();
  return habit;
}

export async function updateHabit(
  id: string,
  patch: Partial<Pick<Habit, "name" | "emoji" | "archived" | "sortOrder" | "remindAt" | "frequency" | "everyN" | "days">>,
) {
  const h = await db.habits.get(id);
  if (!h) return;
  await db.habits.put({ ...h, ...patch, updatedAt: now(), dirty: 1 });
  poke();
}

/** Swap a habit with its neighbour in the visible order. */
export async function moveHabit(id: string, dir: -1 | 1) {
  await db.transaction("rw", db.habits, async () => {
    const h = await db.habits.get(id);
    if (!h) return;
    const list = (await db.habits.where("kind").equals(h.kind).toArray())
      .filter((x) => !x.archived)
      .sort((a, b) => a.sortOrder - b.sortOrder);
    const i = list.findIndex((x) => x.id === id);
    const j = i + dir;
    if (j < 0 || j >= list.length) return;
    [list[i], list[j]] = [list[j], list[i]];
    const t = now();
    await db.habits.bulkPut(list.map((x, k) => ({ ...x, sortOrder: k, updatedAt: t, dirty: 1 as const })));
  });
  poke();
}

// Water ----------------------------------------------------------------------

export async function addStand(day: Day, delta: number) {
  const goal = (await getSettings()).standGoal || 8;
  const count = await db.transaction("rw", db.stands, async () => {
    const cur = await db.stands.get(day);
    const count = Math.max(0, Math.min(100, (cur?.count ?? 0) + delta));
    await db.stands.put({ day, count, goal, updatedAt: now(), dirty: 1 });
    return count;
  });
  poke();
  return count;
}

export async function addWater(day: Day, delta: number) {
  const { waterGoal } = await getSettings();
  const count = await db.transaction("rw", db.water, async () => {
    const cur = await db.water.get(day);
    const count = Math.max(0, Math.min(100, (cur?.count ?? 0) + delta));
    await db.water.put({ day, count, goal: waterGoal, updatedAt: now(), dirty: 1 });
    return count;
  });
  poke();
  return count;
}

// Weight ---------------------------------------------------------------------

export async function logWeight(day: Day, weightKg: number) {
  const kg = Math.round(weightKg * 100) / 100;
  if (!(kg >= 20 && kg <= 400)) throw new Error("That weight doesn't look right");
  // The first weigh-in is where the journey starts, unless a start was set by hand.
  // It keeps the seed's old stamp, so settings already backed up still win.
  const s = await getSettings();
  if (s.updatedAt === EPOCH && (await db.weights.count()) === 0) await db.settings.put({ ...s, startWeightKg: kg });
  await db.weights.put({ day, weightKg: kg, deleted: false, updatedAt: now(), dirty: 1 });
  poke();
}

export async function logWaist(day: Day, cm: number) {
  const n = Math.round(cm * 10) / 10;
  if (!(n >= 40 && n <= 200)) throw new Error("That waist doesn't look right");
  await db.waists.put({ day, cm: n, deleted: false, updatedAt: now(), dirty: 1 });
  poke();
}

export async function deleteWaist(day: Day) {
  const w = await db.waists.get(day);
  if (!w) return;
  await db.waists.put({ ...w, deleted: true, updatedAt: now(), dirty: 1 });
  poke();
}

export async function deleteWeight(day: Day) {
  const w = await db.weights.get(day);
  if (!w) return;
  await db.weights.put({ ...w, deleted: true, updatedAt: now(), dirty: 1 });
  poke();
}

// Check-ins: mood, sleep, meals. Passing null clears (tap the selected option again).

export async function setMood(day: Day, mood: Mood | null) {
  await db.moods.put({ day, mood, updatedAt: now(), dirty: 1 });
  poke();
}

export async function setSleep(day: Day, hours: number | null) {
  await db.sleep.put({ day, hours, updatedAt: now(), dirty: 1 });
  poke();
}

export async function setMeal(day: Day, slot: MealSlot, quality: MealQuality | null) {
  await db.meals.put({ key: mealKey(day, slot), day, slot, quality, updatedAt: now(), dirty: 1 });
  poke();
}

// Workouts -------------------------------------------------------------------

/** Common home-gym kit, offered as one-tap adds. */
export const MACHINE_SUGGESTIONS: { name: string; emoji: string; kind: MachineKind }[] = [
  { name: "Treadmill", emoji: "🏃", kind: "cardio" },
  { name: "Exercise bike", emoji: "🚴", kind: "cardio" },
  { name: "Elliptical", emoji: "⛷️", kind: "cardio" },
  { name: "Rowing machine", emoji: "🚣", kind: "cardio" },
  { name: "Chest press", emoji: "💪", kind: "strength" },
  { name: "Lat pulldown", emoji: "⬇️", kind: "strength" },
  { name: "Seated row", emoji: "↔️", kind: "strength" },
  { name: "Shoulder press", emoji: "⬆️", kind: "strength" },
  { name: "Leg press", emoji: "🦵", kind: "strength" },
  { name: "Leg extension", emoji: "🦿", kind: "strength" },
  { name: "Leg curl", emoji: "🔁", kind: "strength" },
  { name: "Cable machine", emoji: "🪢", kind: "strength" },
  { name: "Dumbbells", emoji: "🏋️", kind: "strength" },
  { name: "Smith machine", emoji: "🏗️", kind: "strength" },
];

export async function addMachine(input: { name: string; emoji: string; kind: MachineKind }) {
  const all = await db.machines.toArray();
  const m: Machine = {
    id: crypto.randomUUID(),
    name: input.name.trim().slice(0, 60),
    emoji: input.emoji.trim() || "🏋️",
    kind: input.kind,
    sortOrder: all.reduce((mx, x) => Math.max(mx, x.sortOrder + 1), 0),
    archived: false,
    updatedAt: now(),
    dirty: 1,
  };
  await db.machines.put(m);
  poke();
  return m;
}

export async function updateMachine(id: string, patch: Partial<Pick<Machine, "name" | "emoji" | "kind" | "archived" | "sortOrder">>) {
  const m = await db.machines.get(id);
  if (!m) return;
  await db.machines.put({ ...m, ...patch, updatedAt: now(), dirty: 1 });
  poke();
}

export async function addSet(
  day: Day,
  machineId: string,
  v: { reps?: number | null; weightKg?: number | null; minutes?: number | null },
) {
  const clamp = (x: number | null | undefined, lo: number, hi: number) =>
    x == null || !Number.isFinite(x) ? null : Math.min(hi, Math.max(lo, Math.round(x * 100) / 100));
  const set: WorkoutSet = {
    id: crypto.randomUUID(),
    day,
    machineId,
    at: now(),
    reps: clamp(v.reps, 0, 500),
    weightKg: clamp(v.weightKg, 0, 500),
    minutes: clamp(v.minutes, 0, 600),
    deleted: false,
    updatedAt: now(),
    dirty: 1,
  };
  await db.sets.put(set);
  poke();
  return set;
}

/** Fix a logged set in place. The time it was logged stays, so the order does not jump. */
export async function updateSet(
  id: string,
  v: { reps?: number | null; weightKg?: number | null; minutes?: number | null },
) {
  const cur = await db.sets.get(id);
  if (!cur || cur.deleted) return;
  const clamp = (x: number | null | undefined, lo: number, hi: number) =>
    x == null || !Number.isFinite(x) ? null : Math.min(hi, Math.max(lo, Math.round(x * 100) / 100));
  await db.sets.put({
    ...cur,
    reps: v.reps === undefined ? cur.reps : clamp(v.reps, 0, 500),
    weightKg: v.weightKg === undefined ? cur.weightKg : clamp(v.weightKg, 0, 500),
    minutes: v.minutes === undefined ? cur.minutes : clamp(v.minutes, 0, 600),
    updatedAt: now(),
    dirty: 1,
  });
  poke();
}

/** Every live set, oldest first. Sorted in memory: `at` isn't indexed, and years of sets are still small. */
export async function listSets(): Promise<WorkoutSet[]> {
  const all = await db.sets.toArray();
  return all.filter((s) => !s.deleted).sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0));
}

/** Copy a past day's sets onto today. Skips machines that are gone or archived. */
export async function repeatSession(day: Day, source: WorkoutSet[], liveMachineIds: ReadonlySet<string>) {
  const ids: string[] = [];
  for (const s of source) {
    if (!liveMachineIds.has(s.machineId) || s.deleted) continue;
    const made = await addSet(day, s.machineId, { reps: s.reps, weightKg: s.weightKg, minutes: s.minutes });
    ids.push(made.id);
  }
  return ids;
}

export async function deleteSet(id: string) {
  const s = await db.sets.get(id);
  if (!s) return;
  await db.sets.put({ ...s, deleted: true, updatedAt: now(), dirty: 1 });
  poke();
}

// Galaxy Watch / Health Connect imports --------------------------------------

/**
 * Log a watch workout as one cardio set. `id` is derived from the workout itself,
 * so importing it again is a no-op, and a set you deleted or edited stays that way.
 * The machine is found by name (Treadmill joins your Treadmill) or created.
 */
export async function importWatchSet(input: { id: string; day: Day; at: string; minutes: number; name: string; emoji: string }) {
  if (await db.sets.get(input.id)) return false;
  const wanted = input.name.toLowerCase();
  const machine = (await db.machines.toArray()).find((m) => m.name.trim().toLowerCase() === wanted) ?? (await addMachine({ name: input.name, emoji: input.emoji, kind: "cardio" }));
  await db.sets.put({
    id: input.id,
    day: input.day,
    machineId: machine.id,
    at: input.at,
    reps: null,
    weightKg: null,
    minutes: Math.min(600, Math.max(0, Math.round(input.minutes))),
    deleted: false,
    updatedAt: now(),
    dirty: 1,
  });
  poke();
  return true;
}

/** Tick a habit for a day only if that day has no entry at all, ticked or unticked. */
export async function tickIfUntouched(habitId: string, day: Day): Promise<boolean> {
  const key = logKey(habitId, day);
  const wrote = await db.transaction("rw", db.habitLogs, async () => {
    if (await db.habitLogs.get(key)) return false;
    await db.habitLogs.put({ key, habitId, day, done: true, updatedAt: now(), dirty: 1 });
    return true;
  });
  if (wrote) poke();
  return wrote;
}
