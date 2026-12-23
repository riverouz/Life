import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import {
  addHabit,
  addMachine,
  addSet,
  addWater,
  deleteSet,
  updateSet,
  deleteWeight,
  claimDevice,
  clearLocalBook,
  ensureSeed,
  listSets,
  logWeight,
  moveHabit,
  SEED_IDS,
  setMeal,
  setMood,
  setSleep,
  toggleHabit,
} from "./actions";
import { db } from "./db";

const T = "2026-12-08";

beforeEach(async () => {
  await Promise.all(db.tables.map((t) => t.clear()));
});

describe("local actions", () => {
  it("seeds once, with fixed ids", async () => {
    await ensureSeed(T);
    await ensureSeed(T);
    const habits = await db.habits.toArray();
    expect(habits).toHaveLength(4);
    expect(habits.map((h) => h.id)).toContain(SEED_IDS.walk);
    expect((await db.settings.get("me"))?.journeyStart).toBe(T);
  });

  it("toggles a habit on and off, marking it dirty", async () => {
    await ensureSeed(T);
    expect(await toggleHabit(SEED_IDS.water, T)).toBe(true);
    expect(await toggleHabit(SEED_IDS.water, T)).toBe(false);
    const log = await db.habitLogs.get(`${SEED_IDS.water}|${T}`);
    expect(log).toMatchObject({ done: false, dirty: 1 });
  });

  it("counts water and never goes below zero", async () => {
    await ensureSeed(T);
    await addWater(T, 1);
    await addWater(T, 1);
    expect(await addWater(T, -5)).toBe(0);
    expect(await addWater(T, 1)).toBe(1);
    expect((await db.water.get(T))?.goal).toBe(8);
  });

  it("logs, overwrites and soft-deletes weight", async () => {
    await logWeight(T, 105.04);
    await logWeight(T, 104.6);
    expect((await db.weights.get(T))?.weightKg).toBe(104.6);
    await deleteWeight(T);
    expect((await db.weights.get(T))?.deleted).toBe(true);
    await expect(logWeight(T, 1050)).rejects.toThrow();
  });

  it("starts a new phone with nobody's numbers, and the journey at the first weigh-in", async () => {
    await ensureSeed(T);
    expect((await db.habits.get(SEED_IDS.walk))).toMatchObject({ name: "5-minute walk", remindAt: null });
    await logWeight(T, 61.2);
    await logWeight(T, 60.9);
    const s = (await db.settings.get("me"))!;
    expect(s.startWeightKg).toBe(61.2);
    expect(s.updatedAt < "1970-01-01T00:00:00.000Z").toBe(true); // backed-up settings still win
  });

  it("adds habits at the end and reorders them", async () => {
    await ensureSeed(T);
    const h = await addHabit({ name: "  Workout ", emoji: "🏋️", kind: "habit" }, T);
    expect(h).toMatchObject({ name: "Workout", sortOrder: 2 });
    await moveHabit(h.id, -1);
    const order = (await db.habits.where("kind").equals("habit").sortBy("sortOrder")).map((x) => x.id);
    expect(order).toEqual([SEED_IDS.water, h.id, SEED_IDS.walk]);
  });

  it("records and clears check-ins", async () => {
    await setMood(T, 4);
    await setMood(T, null);
    await setSleep(T, 7);
    await setMeal(T, "lunch", "healthy");
    await setMeal(T, "lunch", "ok");
    expect(await db.moods.get(T)).toMatchObject({ mood: null, dirty: 1 });
    expect((await db.sleep.get(T))?.hours).toBe(7);
    expect(await db.meals.where("day").equals(T).toArray()).toEqual([expect.objectContaining({ slot: "lunch", quality: "ok" })]);
  });

  it("logs workout sets per machine, clamped and soft-deletable", async () => {
    const press = await addMachine({ name: " Leg press ", emoji: "🦵", kind: "strength" });
    const bike = await addMachine({ name: "Bike", emoji: "", kind: "cardio" });
    expect(press).toMatchObject({ name: "Leg press", sortOrder: 0 });
    expect(bike).toMatchObject({ emoji: "🏋️", sortOrder: 1 });
    const a = await addSet(T, press.id, { reps: 10, weightKg: 42.5 });
    await addSet(T, bike.id, { minutes: 20 });
    expect(await addSet(T, press.id, { reps: 9999, weightKg: -3 })).toMatchObject({ reps: 500, weightKg: 0 });
    await updateSet(a.id, { reps: 8, weightKg: 40 });
    expect(await db.sets.get(a.id)).toMatchObject({ reps: 8, weightKg: 40, dirty: 1 });
    await deleteSet(a.id);
    expect(await db.sets.get(a.id)).toMatchObject({ deleted: true, dirty: 1 });
    expect(await db.sets.where("day").equals(T).count()).toBe(3);
    // What the Workout screen reads: live sets only, oldest first.
    const live = await listSets();
    expect(live.map((x) => x.minutes ?? x.reps).sort((x, y) => x! - y!)).toEqual([20, 500]);
    expect(live.every((x, i) => i === 0 || live[i - 1].at <= x.at)).toBe(true);
  });

  it("keeps a first sign-in and wipes the book when a different person signs in", async () => {
    await ensureSeed(T);
    await logWeight(T, 105);
    await claimDevice("person-a");
    expect((await db.weights.get(T))?.weightKg).toBe(105);

    await claimDevice("person-a");
    expect((await db.weights.get(T))?.weightKg).toBe(105);

    await claimDevice("person-b");
    expect(await db.weights.get(T)).toBeUndefined();
    expect((await db.meta.get("userId"))?.value).toBe("person-b");

    await logWeight(T, 99);
    await clearLocalBook();
    expect(await db.weights.get(T)).toBeUndefined();
    expect(await db.meta.get("userId")).toBeUndefined();
    expect(await db.habits.count()).toBe(4);
  });
});
