import "fake-indexeddb/auto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { addMachine, addSet, deleteSet, listSets, restoreSet } from "./actions";
import { db } from "./db";
import { LEGACY_WEEKLY_STAKE_KEY, readLocalWeeklyStake, WEEKLY_STAKE_STORAGE_KEY } from "./duo/worldSync";
import { formatStageDuration } from "@/components/us/health/Stat";

describe("Waves 48–51 helpers and actions", () => {
  beforeEach(async () => {
    await db.sets.clear();
    await db.machines.clear();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("readLocalWeeklyStake prefers current key, falls back to legacy, trims, and survives errors", () => {
    const store = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => store.set(k, v),
      removeItem: (k: string) => store.delete(k),
    });

    expect(readLocalWeeklyStake()).toBe("");
    store.set(LEGACY_WEEKLY_STAKE_KEY, "  Winner picks dinner  ");
    expect(readLocalWeeklyStake()).toBe("Winner picks dinner");
    store.set(WEEKLY_STAKE_STORAGE_KEY, "  Loser makes tea ");
    expect(readLocalWeeklyStake()).toBe("Loser makes tea");

    vi.stubGlobal("localStorage", {
      getItem: () => {
        throw new Error("SecurityError");
      },
    });
    expect(readLocalWeeklyStake()).toBe("");
  });

  it("formatStageDuration formats sleep stage totals in English and Arabic", () => {
    expect(formatStageDuration(0, "en")).toBe("0m");
    expect(formatStageDuration(45, "en")).toBe("45m");
    expect(formatStageDuration(60, "en")).toBe("1h");
    expect(formatStageDuration(405, "en")).toBe("6h 45m");

    expect(formatStageDuration(0, "ar")).toBe("0\u062f");
    expect(formatStageDuration(45, "ar")).toBe("45\u062f");
    expect(formatStageDuration(60, "ar")).toBe("1\u0633");
    expect(formatStageDuration(405, "ar")).toBe("6\u0633 45\u062f");
  });

  it("restoreSet brings back a deleted workout set with original id, timestamp, and values", async () => {
    const machine = await addMachine({ name: "Bench press", emoji: "🏋️", kind: "strength" });
    const created = await addSet("2026-12-30", machine.id, { weightKg: 82.5, reps: 8 });
    expect((await listSets()).map((s) => s.id)).toEqual([created.id]);

    await deleteSet(created.id);
    expect(await listSets()).toEqual([]);

    await restoreSet(created.id);
    const live = await listSets();
    expect(live).toHaveLength(1);
    expect(live[0]).toMatchObject({
      id: created.id,
      machineId: machine.id,
      at: created.at,
      weightKg: 82.5,
      reps: 8,
      deleted: false,
      dirty: 1,
    });
  });
});
