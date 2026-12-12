// Sample data for trying the design with a lived-in book: seven weeks of habits, water,
// weigh-ins, sleep, moods, meals and gym sessions. Opened with ?demo=1 in a browser that
// has no real data worth keeping. Rows are written clean (dirty 0), so they never upload.

import { ensureSeed, SEED_IDS } from "./actions";
import { addDays, todayIn, weekday, type Day } from "./dates";
import { db, logKey, mealKey, type Habit, type HabitLog, type MealLog, type MoodLog, type SleepLog, type WaistLog, type WaterLog, type WeightLog, type Machine, type MealQuality, type MealSlot, type Mood, type WorkoutSet, type Entry } from "./db";
import { updatePrefs } from "./entries";

const STAMP = "2026-01-01T00:00:00.000Z";
const DAYS = 49;

/** A small repeatable random source, so the sample book looks the same every time. */
export function seeded(seed: number) {
  let x = seed >>> 0 || 1;
  return () => {
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    return ((x >>> 0) % 10000) / 10000;
  };
}

export const DEMO_HABITS: { id: string; name: string; emoji: string }[] = [
  { id: "d0000000-0000-4000-8000-000000000011", name: "Healthy meal", emoji: "🥗" },
  { id: "d0000000-0000-4000-8000-000000000012", name: "10 minutes outside", emoji: "☀️" },
  { id: "d0000000-0000-4000-8000-000000000013", name: "In bed by midnight", emoji: "🌙" },
];

const DEMO_MACHINES: { id: string; name: string; emoji: string; kind: Machine["kind"]; kg: number }[] = [
  { id: "d0000000-0000-4000-8000-000000000021", name: "Treadmill", emoji: "🏃", kind: "cardio", kg: 0 },
  { id: "d0000000-0000-4000-8000-000000000022", name: "Chest press", emoji: "💪", kind: "strength", kg: 40 },
  { id: "d0000000-0000-4000-8000-000000000023", name: "Lat pulldown", emoji: "⬇️", kind: "strength", kg: 45 },
  { id: "d0000000-0000-4000-8000-000000000024", name: "Leg press", emoji: "🦵", kind: "strength", kg: 90 },
];

const DEMO_GRATITUDE = [
  "Dinner with the family",
  "A long walk in the evening",
  "Good news about the hall",
  "Slept well for once",
  "Coffee with an old friend",
  "Finished the week at the gym",
];

/** The weight on day i of the sample journey: about 0.1 kg a day down, with water-weight wobble. */
export function demoWeight(i: number, rand: () => number) {
  return Math.round((96.4 - i * 0.1 + (rand() - 0.5) * 0.8) * 10) / 10;
}

export async function seedDemo(today: Day = todayIn()) {
  await ensureSeed(today);
  const rand = seeded(20261212);
  const start = addDays(today, -DAYS);
  const habits: Habit[] = DEMO_HABITS.map((h, i) => ({
    ...h,
    kind: "habit",
    sortOrder: 2 + i,
    startDay: start,
    archived: false,
    remindAt: null,
    updatedAt: STAMP,
    dirty: 0,
  }));
  const habitIds = [SEED_IDS.water, SEED_IDS.walk, ...DEMO_HABITS.map((h) => h.id)];
  const machines: Machine[] = DEMO_MACHINES.map((m, i) => ({ id: m.id, name: m.name, emoji: m.emoji, kind: m.kind, sortOrder: i, archived: false, updatedAt: STAMP, dirty: 0 }));

  const logs: HabitLog[] = [];
  const water: WaterLog[] = [];
  const weights: WeightLog[] = [];
  const waists: WaistLog[] = [];
  const moods: MoodLog[] = [];
  const sleep: SleepLog[] = [];
  const meals: MealLog[] = [];
  const sets: WorkoutSet[] = [];
  const entries: Entry[] = [];
  const entry = (kind: string, day: Day, data: Record<string, unknown>, id?: string) =>
    entries.push({ id: id ?? `d-${kind}-${day}-${entries.length}`, kind, day, data, deleted: false, updatedAt: STAMP, dirty: 0 });
  for (let i = 0; i <= DAYS; i++) {
    const day = addDays(start, i);
    const isToday = day === today;
    // Habits: most days most things, getting steadier over the weeks. Today is half done.
    habitIds.forEach((id, k) => {
      const done = isToday ? k < 2 : rand() < 0.62 + (i / DAYS) * 0.25;
      if (done) logs.push({ key: logKey(id, day), habitId: id, day, done: true, updatedAt: STAMP, dirty: 0 as const });
    });
    water.push({ day, count: isToday ? 5 : Math.min(10, 6 + Math.floor(rand() * 5)), goal: 8, updatedAt: STAMP, dirty: 0 as const });
    if (isToday || i % 2 === 0 || rand() < 0.3) weights.push({ day, weightKg: demoWeight(i, rand), deleted: false, updatedAt: STAMP, dirty: 0 as const });
    if (i % 7 === 0) waists.push({ day, cm: Math.round((104 - i * 0.12) * 10) / 10, deleted: false, updatedAt: STAMP, dirty: 0 as const });
    moods.push({ day, mood: (isToday ? 4 : Math.min(5, 3 + Math.floor(rand() * 3))) as Mood, updatedAt: STAMP, dirty: 0 as const });
    sleep.push({ day, hours: isToday ? 7.5 : Math.round((6 + rand() * 2.4) * 2) / 2, updatedAt: STAMP, dirty: 0 as const });
    if (!isToday) {
      (["breakfast", "lunch", "dinner"] as MealSlot[]).forEach((slot) => {
        const r = rand();
        const quality: MealQuality = r < 0.65 ? "healthy" : r < 0.9 ? "ok" : "bad";
        meals.push({ key: mealKey(day, slot), day, slot, quality, updatedAt: STAMP, dirty: 0 as const });
        // Names for the last two weeks, so the meal sheet has usual meals to offer.
        if (i > DAYS - 15) {
          const list = DEMO_MEALS[slot];
          entry("mealName", day, { slot, name: list[Math.floor(rand() * list.length)] }, `meal-name|${day}|${slot}`);
        }
      });
    }
    // Energy, a gratitude line, tea and coffee, journal notes and weekly tape measures.
    entry("energy", day, { level: Math.min(5, 2 + Math.floor(rand() * 4)) }, `energy-${day}`);
    if (!isToday && rand() < 0.7) entry("gratitude", day, { text: DEMO_GRATITUDE[Math.floor(rand() * DEMO_GRATITUDE.length)] }, `gratitude-${day}`);
    const cups = isToday ? 1 : Math.floor(rand() * 3) + 1;
    for (let c = 0; c < cups; c++) entry("drink", day, { type: c === 0 ? "coffee" : rand() < 0.7 ? "tea" : "coffee" });
    if (!isToday && rand() < 0.35) entry("journal", day, { mood: 4, tags: [], text: DEMO_GRATITUDE[Math.floor(rand() * DEMO_GRATITUDE.length)] });
    if (i % 7 === 0) {
      const k = i / 7;
      const r1 = (n: number) => Math.round(n * 10) / 10;
      entry("measure", day, { chest: r1(108 - k * 0.6), shoulders: r1(121 - k * 0.2), hips: r1(109 - k * 0.7), arm: r1(35 + k * 0.1), thigh: r1(62 - k * 0.3), neck: r1(41.5 - k * 0.1) }, `measure-${day}`);
    }
    // Gym on Sunday, Tuesday and Thursday, sometimes skipped.
    if ([0, 2, 4].includes(weekday(day)) && !isToday && rand() < 0.85) {
      DEMO_MACHINES.forEach((m, k) => {
        const reps = m.kind === "cardio" ? 1 : 3;
        for (let r = 0; r < reps; r++) {
          sets.push({
            id: `d-set-${day}-${k}-${r}`,
            day,
            machineId: m.id,
            at: `${day}T17:${String(10 + k * 8 + r * 2).padStart(2, "0")}:00.000Z`,
            reps: m.kind === "cardio" ? null : 10 + Math.floor(rand() * 3),
            weightKg: m.kind === "cardio" ? null : m.kg + Math.floor(i / 10) * 2.5,
            minutes: m.kind === "cardio" ? 15 + Math.floor(rand() * 10) : null,
            deleted: false,
            updatedAt: STAMP,
            dirty: 0,
          });
        }
      });
    }
  }

  entry("letter", addDays(start, 3), { text: "To the morning of the wedding: you did it, one day at a time." }, "d-letter-1");
  await db.entries.bulkPut(entries);
  await db.transaction("rw", [db.settings, db.habits, db.habitLogs, db.water, db.weights, db.waists, db.moods, db.sleep, db.meals, db.machines, db.sets], async () => {
    const s = await db.settings.get("me");
    if (s) await db.settings.put({ ...s, journeyStart: start, startWeightKg: 96.4, goalWeightKg: 86, heightCm: 178, waterGoal: 8, gymDays: "024", workoutGoalDays: 3, supplementsEnabled: true });
    await db.habits.bulkPut(habits);
    // Start the sample habits clean, so a second ?demo=1 doesn't pile onto the first.
    await db.habitLogs.where("habitId").anyOf(habitIds).filter((l) => l.day >= start && l.dirty === 0).delete();
    await db.habitLogs.bulkPut(logs);
    await db.water.bulkPut(water);
    await db.weights.bulkPut(weights);
    await db.waists.bulkPut(waists);
    await db.moods.bulkPut(moods);
    await db.sleep.bulkPut(sleep);
    await db.meals.bulkPut(meals);
    await db.machines.bulkPut(machines);
    await db.sets.bulkPut(sets);
  });
  await updatePrefs((p) => ({ seen: Array.from(new Set([...p.seen, "welcome", "whatsnew-2026-12-11"])) }));
}

const DEMO_MEALS: Record<MealSlot, string[]> = {
  breakfast: ["Eggs and bread", "Oats with dates", "Labneh and cucumber"],
  lunch: ["Chicken and rice", "Lentil soup", "Grilled fish salad"],
  dinner: ["Yogurt and fruit", "Chicken shawarma plate", "Tuna salad"],
};

/** True when this page was opened with ?demo=1. */
export function wantsDemo(search: string) {
  return new URLSearchParams(search).get("demo") === "1";
}
