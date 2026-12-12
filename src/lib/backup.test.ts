import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import { addMachine, addSet, ensureSeed, logWeight, setDayNote, setMood, SEED_IDS, toggleHabit } from "./actions";
import { backupDue, exportBackup, importBackup, lastBackupAt } from "./backup";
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

describe("backup photos", () => {
  it("carries progress photos to a new phone, once", async () => {
    const blob = new Blob([new Uint8Array([255, 216, 255, 1, 2, 3])], { type: "image/jpeg" });
    await db.photos.put({ id: "p1", kind: "progress", day: T, tag: "front", blob, at: "2026-12-09T10:00:00Z" });
    const json = JSON.parse(JSON.stringify(await exportBackup()));
    expect(json.photos).toHaveLength(1);

    await Promise.all(db.tables.map((t) => t.clear()));
    expect((await importBackup(json)).added).toBe(1);
    const back = await db.photos.get("p1");
    expect(back?.tag).toBe("front");
    expect([...new Uint8Array(await back!.blob.arrayBuffer())]).toEqual([255, 216, 255, 1, 2, 3]);
    expect((await importBackup(json)).unchanged).toBe(1);
  });

  it("skips a photo entry that isn't an image", async () => {
    const r = await importBackup({ app: "life", version: 1, exportedAt: "", tables: {}, photos: [{ id: "x", kind: "progress", day: T, tag: "front", at: "", type: "text/html", data: "PGI+" }] });
    expect(r.invalid).toBe(1);
    expect(await db.photos.count()).toBe(0);
  });
});


describe("backupDue", () => {
  const base = { startDay: "2026-11-01", snoozedUntil: null, synced: false };
  it("asks 30 days after the last backup", () => {
    expect(backupDue({ ...base, lastDay: "2026-11-20", today: "2026-12-19" })).toBe(false);
    expect(backupDue({ ...base, lastDay: "2026-11-20", today: "2026-12-20" })).toBe(true);
  });
  it("counts from the start when there's never been one", () => {
    expect(backupDue({ ...base, lastDay: null, today: "2026-12-01" })).toBe(true);
    expect(backupDue({ ...base, lastDay: null, today: "2026-11-15" })).toBe(false);
  });
  it("waits after a later, and never asks when synced", () => {
    expect(backupDue({ ...base, lastDay: null, today: "2026-12-05", snoozedUntil: "2026-12-08" })).toBe(false);
    expect(backupDue({ ...base, lastDay: null, today: "2026-12-05", synced: true })).toBe(false);
  });
});
