import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import { db } from "./db";
import { newestPresence } from "./duo/store";
import { nightAfter } from "./nativeReminders";
import { deleteRoutine, listRoutines, restoreRoutine, saveRoutine } from "./routines";
import { remoteWins } from "./sync";

describe("Waves 52–55 helpers and routine undo", () => {
  beforeEach(async () => {
    await db.entries.clear();
  });

  it("newestPresence handles undefined, empty array, single, and unsorted entries", () => {
    expect(newestPresence(undefined)).toBeUndefined();
    expect(newestPresence([])).toBeUndefined();
    expect(newestPresence([{ user: "a", place: "home", t: 10 }])).toEqual({ user: "a", place: "home", t: 10 });
    expect(
      newestPresence([
        { user: "a", place: "chat", t: 25 },
        { user: "a", place: "play", t: 90 },
        { user: "a", place: "me", t: 40 },
      ]),
    ).toEqual({ user: "a", place: "play", t: 90 });
  });

  it("remoteWins protects newer finite dirty rows and recovers from NaN timestamps", () => {
    expect(remoteWins(undefined, "2026-12-30T10:00:00.000Z")).toBe(true);
    expect(remoteWins({ dirty: 0, updatedAt: "2026-12-30T12:00:00.000Z" }, "2026-12-30T10:00:00.000Z")).toBe(true);
    expect(remoteWins({ dirty: 1, updatedAt: "2026-12-30T09:00:00.000Z" }, "2026-12-30T10:00:00.000Z")).toBe(true);
    expect(remoteWins({ dirty: 1, updatedAt: "2026-12-30T10:00:00.000Z" }, "2026-12-30T10:00:00.000Z")).toBe(true);
    expect(remoteWins({ dirty: 1, updatedAt: "2026-12-30T11:00:00.000Z" }, "2026-12-30T10:00:00.000Z")).toBe(false);
    expect(remoteWins({ dirty: 1, updatedAt: "not-a-date" }, "2026-12-30T10:00:00.000Z")).toBe(true);
    expect(remoteWins({ dirty: 1, updatedAt: "2026-12-30T10:00:00.000Z" }, "invalid")).toBe(false);
  });

  it("nightAfter computes finite bed < wake bounds with wake > at across evening, after-midnight, and invalid times", () => {
    const evening = Date.parse("2026-12-30T18:00:00+03:00");
    const n1 = nightAfter(evening, "2026-12-30", "23:00", "07:00", "Asia/Baghdad");
    expect(Number.isFinite(n1.bed) && Number.isFinite(n1.wake)).toBe(true);
    expect(n1.wake).toBeGreaterThan(evening);
    expect(n1.bed).toBeLessThan(n1.wake);

    const lateNight = Date.parse("2026-12-31T01:30:00+03:00");
    const n2 = nightAfter(lateNight, "2026-12-30", "23:00", "07:00", "Asia/Baghdad");
    expect(Number.isFinite(n2.bed) && Number.isFinite(n2.wake)).toBe(true);
    expect(n2.wake).toBeGreaterThan(lateNight);
    expect(n2.bed).toBeLessThan(n2.wake);

    const fallback = nightAfter(evening, "2026-12-30", "bad-bed", "bad-wake", "Asia/Baghdad");
    expect(Number.isFinite(fallback.bed) && Number.isFinite(fallback.wake)).toBe(true);
    expect(fallback.wake).toBe(evening + 8 * 3_600_000);
    expect(fallback.bed).toBe(evening);
  });

  it("saveRoutine, deleteRoutine, and restoreRoutine round-trip cleanly", async () => {
    const saved = await saveRoutine("Push", ["m1", "m2", "m1"]);
    expect(saved.machineIds).toEqual(["m1", "m2"]);
    expect((await listRoutines()).map((r) => r.id)).toEqual([saved.id]);

    await deleteRoutine(saved.id);
    expect(await listRoutines()).toEqual([]);

    await restoreRoutine(saved.id);
    expect(await listRoutines()).toEqual([saved]);
  });
});
