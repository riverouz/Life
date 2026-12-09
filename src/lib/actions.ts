import { db, logKey, mealKey, type Habit, type HabitKind, type MealQuality, type MealSlot, type Mood, type Settings } from "./db";
import { DEFAULT_TZ, todayIn, type Day } from "./dates";

// Every write: local first, mark dirty, poke the sync loop. Never awaits the network.

const EPOCH = "1970-01-01T00:00:00.000Z"; // seeds lose to anything real on sync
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
  heightCm: 177,
  startWeightKg: 105,
  goalWeightKg: null,
  waterGoal: 8,
  waterUnit: "glass",
  waterUnitMl: 250,
  supplementsEnabled: false,
  showMood: true,
  showSleep: true,
  showMeals: true,
  timezone: DEFAULT_TZ,
};

/** One-tap suggestions in "Add habit". */
export const HABIT_SUGGESTIONS: { name: string; emoji: string; kind: HabitKind }[] = [
  { name: "Healthy meal", emoji: "🥗", kind: "habit" },
  { name: "Workout", emoji: "🏋️", kind: "habit" },
  { name: "In bed by midnight", emoji: "🌙", kind: "habit" },
  { name: "Protein shake", emoji: "🥤", kind: "habit" },
  { name: "Creatine", emoji: "💊", kind: "habit" },
  { name: "10 minutes outside", emoji: "☀️", kind: "habit" },
];

/** First launch: two tiny habits, two (hidden) supplements, default settings. */
export async function ensureSeed(today: Day = todayIn()) {
  await db.transaction("rw", db.settings, db.habits, async () => {
    if (!(await db.settings.get("me"))) {
      await db.settings.put({ ...DEFAULT_SETTINGS, journeyStart: today, updatedAt: EPOCH, dirty: 1 });
    }
    if ((await db.habits.count()) === 0) {
      const seed = (id: string, name: string, emoji: string, kind: HabitKind, sortOrder: number): Habit => ({
        id, name, emoji, kind, sortOrder, startDay: today, archived: false, updatedAt: EPOCH, dirty: 1,
      });
      await db.habits.bulkPut([
        seed(SEED_IDS.water, "Finished my water bottle", "💧", "habit", 0),
        seed(SEED_IDS.walk, "5-min walk after my 12 PM pill", "🚶", "habit", 1),
        seed(SEED_IDS.whey, "Whey protein", "🥤", "supplement", 0),
        seed(SEED_IDS.creatine, "Creatine", "💪", "supplement", 1),
      ]);
    }
  });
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

export async function addHabit(input: { name: string; emoji: string; kind: HabitKind }, today: Day = todayIn()) {
  const siblings = await db.habits.where("kind").equals(input.kind).toArray();
  const habit: Habit = {
    id: crypto.randomUUID(),
    name: input.name.trim().slice(0, 80),
    emoji: input.emoji || "✅",
    kind: input.kind,
    sortOrder: siblings.reduce((m, h) => Math.max(m, h.sortOrder + 1), 0),
    startDay: today,
    archived: false,
    updatedAt: now(),
    dirty: 1,
  };
  await db.habits.put(habit);
  poke();
  return habit;
}

export async function updateHabit(id: string, patch: Partial<Pick<Habit, "name" | "emoji" | "archived" | "sortOrder">>) {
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
  await db.weights.put({ day, weightKg: kg, deleted: false, updatedAt: now(), dirty: 1 });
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
