import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import { addMachine, addSet, ensureSeed, logWaist, logWeight, setDayNote, setMood, SEED_IDS, toggleHabit } from "./actions";
import { exportBackup, importBackup, lastBackupAt } from "./backup";
import { db } from "./db";

const T = "2026-12-09";

beforeEach(async () => {
  await Promise.all(db.tables.map((t) => t.clear()));
});

describe("backup", () => {
  it("round-trips everything onto an empty phone", async () => {
    await ensureSeed(T);
    await toggleHabit(SEED_IDS.walk, T);
    await setMood(T, 4);
    await logWeight(T, 103.4);
    await logWaist(T, 96.5);
    await setDayNote(T, "Easy day.");
    const m = await addMachine({ name: "Rower", emoji: "🚣", kind: "cardio" });
    await addSet(T, m.id, { minutes: 15 });
    const json = JSON.parse(JSON.stringify(await exportBackup()));
    expect(await lastBackupAt()).not.toBeNull();
    expect(json.tables.habits[0]).not.toHaveProperty("dirty");

    await Promise.all(db.tables.map((t) => t.clear()));
    const r = await importBackup(json);
    expect(r.invalid).toBe(0);
    expect(r.added).toBeGreaterThan(5);
    expect((await db.moods.get(T))?.mood).toBe(4);
    expect((await db.weights.get(T))?.weightKg).toBe(103.4);
    expect((await db.waists.get(T))?.cm).toBe(96.5);
    expect((await db.habitLogs.get(`${SEED_IDS.walk}|${T}`))?.done).toBe(true);
    expect((await db.sets.where("machineId").equals(m.id).first())?.minutes).toBe(15);
    expect((await db.notes.get(T))?.body).toBe("Easy day.");
  });

  it("never lets an older backup overwrite newer data", async () => {
    await setMood(T, 2);
    const old = JSON.parse(JSON.stringify(await exportBackup()));
    await new Promise((r) => setTimeout(r, 5));
    await setMood(T, 5);
    const r = await importBackup(old);
    expect(r).toMatchObject({ updated: 0, unchanged: 1 });
    expect((await db.moods.get(T))?.mood).toBe(5);
  });

  it("rejects files that aren't backups and skips broken rows", async () => {
    await expect(importBackup({ hello: "world" })).rejects.toThrow("isn't a Life backup");
    const r = await importBackup({ app: "life", version: 1, tables: { moods: [{ day: T }, { day: T, mood: 3, updatedAt: "2026-12-09T10:00:00Z" }] } });
    expect(r).toMatchObject({ added: 1, invalid: 1 });
  });
});
