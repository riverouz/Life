import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import { addHabit, addWater, deleteWeight, ensureSeed, logWeight, moveHabit, SEED_IDS, setMeal, setMood, setSleep, toggleHabit } from "./actions";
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
});
