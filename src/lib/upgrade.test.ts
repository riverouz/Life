import "fake-indexeddb/auto";
import Dexie from "dexie";
import { describe, expect, it } from "vitest";
import { createDB } from "./db";

describe("IndexedDB v1 → latest upgrade", () => {
  it("keeps existing data and adds check-in tables + toggles", async () => {
    const name = "upgrade-test";
    // A phone that installed v1: exactly the v1 schema, with real data in it.
    const v1 = new Dexie(name);
    v1.version(1).stores({
      settings: "id, dirty",
      habits: "id, kind, dirty",
      habitLogs: "key, habitId, day, dirty",
      water: "day, dirty",
      weights: "day, dirty",
      meta: "key",
    });
    await v1.table("settings").put({ id: "me", weddingDate: "2027-03-20", waterGoal: 6, dirty: 0 });
    await v1.table("habitLogs").put({ key: "h|2026-12-08", habitId: "h", day: "2026-12-08", done: true, dirty: 0 });
    await v1.table("weights").put({ day: "2026-12-08", weightKg: 104.2, deleted: false, dirty: 0 });
    v1.close();

    const v2 = createDB(name);
    const s = await v2.settings.get("me");
    expect(s).toMatchObject({
      weddingDate: "2027-03-20",
      waterGoal: 6,
      showMood: true,
      showSleep: true,
      showMeals: true,
      showNotes: true,
      workoutGoalDays: 3,
    });
    expect(await v2.habitLogs.count()).toBe(1);
    expect((await v2.weights.get("2026-12-08"))?.weightKg).toBe(104.2);
    await v2.moods.put({ day: "2026-12-09", mood: 4, updatedAt: "x", dirty: 1 });
    expect(await v2.moods.count()).toBe(1);
    expect(await v2.sets.count()).toBe(0);
    await v2.notes.put({ day: "2026-12-09", body: "Hi", updatedAt: "x", dirty: 1 });
    expect(await v2.notes.count()).toBe(1);
    expect(v2.verno).toBe(6);
    await v2.waists.put({ day: "2026-12-09", cm: 96, deleted: false, updatedAt: "x", dirty: 1 });
    expect((await v2.waists.get("2026-12-09"))?.cm).toBe(96);
    v2.close();
  });
});
