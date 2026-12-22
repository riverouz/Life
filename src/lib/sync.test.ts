import "fake-indexeddb/auto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { beforeEach, describe, expect, it } from "vitest";
import { addMachine, addSet, ensureSeed, setMeal, setMood, setSleep, toggleHabit, updateSettings, SEED_IDS } from "./actions";
import { db } from "./db";
import { pendingCount, syncOnce } from "./sync";

type Row = Record<string, unknown>;
const T = "2026-12-08";

/** Just enough of supabase-js for the sync engine, with a server-side clock. */
function fakeServer() {
  const tables: Record<string, Row[]> = {};
  let tick = 0;
  const stamp = () => new Date(Date.UTC(2030, 0, 1) + ++tick).toISOString();
  const client = {
    from(name: string) {
      const rows = (tables[name] ??= []);
      return {
        select() {
          let after: string | null = null;
          let exact: string | null = null;
          const q = {
            gt: (_c: string, v: string) => ((after = v), q),
            eq: (_c: string, v: string) => ((exact = v), q),
            order: () => q,
            limit: async (n: number) => ({ data: page(0, n), error: null }),
            range: async (from: number, to: number) => ({ data: page(from, to - from + 1), error: null }),
          };
          const page = (from: number, n: number) =>
            rows
              .filter((r) => (exact != null ? r.server_updated_at === exact : (r.server_updated_at as string) > (after ?? "")))
              .sort((a, b) => String(a.server_updated_at).localeCompare(String(b.server_updated_at)))
              .slice(from, from + n);
          return q;
        },
        async upsert(batch: Row[], { onConflict }: { onConflict: string }) {
          const keys = onConflict.split(",");
          for (const r of batch) {
            const row: Row = { user_id: "me", ...r, server_updated_at: stamp() };
            const i = rows.findIndex((x) => keys.every((k) => x[k] === row[k]));
            if (i >= 0) rows[i] = { ...rows[i], ...row };
            else rows.push(row);
          }
          return { error: null };
        },
      };
    },
  };
  return { tables, sb: client as unknown as SupabaseClient, stamp };
}

async function wipeLocal() {
  await Promise.all(db.tables.map((t) => t.clear()));
}

beforeEach(wipeLocal);

describe("sync", () => {
  it("uploads everything from a fresh device and clears dirty flags", async () => {
    const { tables, sb } = fakeServer();
    await ensureSeed(T);
    await toggleHabit(SEED_IDS.walk, T);
    await syncOnce(sb);
    expect(tables.habits).toHaveLength(4);
    expect(tables.habit_logs).toEqual([expect.objectContaining({ habit_id: SEED_IDS.walk, done: true })]);
    expect(await pendingCount()).toBe(0);
  });

  it("a newly seeded device doesn't overwrite real settings on the server", async () => {
    const { tables, sb } = fakeServer();
    await ensureSeed(T);
    await updateSettings({ weddingDate: "2027-03-20" });
    await syncOnce(sb);

    await wipeLocal(); // new phone
    await ensureSeed("2026-12-20");
    await syncOnce(sb);

    expect((await db.settings.get("me"))?.weddingDate).toBe("2027-03-20");
    expect(tables.settings[0].wedding_date).toBe("2027-03-20");
    expect(tables.settings[0].journey_start).toBe(T);
  });

  it("keeps a newer local edit over an older server row", async () => {
    const { tables, sb } = fakeServer();
    await ensureSeed(T);
    await syncOnce(sb);
    tables.settings[0] = { ...tables.settings[0], water_goal: 3, updated_at: "2026-01-01T00:00:00Z", server_updated_at: "2031-01-01T00:00:00Z" };
    await updateSettings({ waterGoal: 12 });
    await syncOnce(sb);
    expect((await db.settings.get("me"))?.waterGoal).toBe(12);
    expect(tables.settings[0].water_goal).toBe(12);
  });

  it("syncs check-ins to a second device", async () => {
    const { sb } = fakeServer();
    await ensureSeed(T);
    await setMood(T, 2);
    await setSleep(T, 6.5);
    await setMeal(T, "dinner", "bad");
    await updateSettings({ showMeals: false });
    await syncOnce(sb);

    await wipeLocal();
    await ensureSeed(T);
    await syncOnce(sb);
    expect((await db.moods.get(T))?.mood).toBe(2);
    expect((await db.sleep.get(T))?.hours).toBe(6.5);
    expect((await db.meals.get(`${T}|dinner`))?.quality).toBe("bad");
    expect((await db.settings.get("me"))?.showMeals).toBe(false);
  });

  it("pushes machines before their sets and syncs workouts to a second device", async () => {
    const { tables, sb } = fakeServer();
    await ensureSeed(T);
    const m = await addMachine({ name: "Chest press", emoji: "💪", kind: "strength" });
    await addSet(T, m.id, { reps: 10, weightKg: 30 });
    await syncOnce(sb);
    expect(tables.machines).toHaveLength(1);
    expect(tables.workout_sets[0]).toMatchObject({ machine_id: m.id, reps: 10, weight_kg: 30 });
    // Parent row must reach the server first (FK on workout_sets).
    expect(String(tables.machines[0].server_updated_at) < String(tables.workout_sets[0].server_updated_at)).toBe(true);

    await wipeLocal();
    await ensureSeed(T);
    await syncOnce(sb);
    expect((await db.machines.get(m.id))?.name).toBe("Chest press");
    expect(await db.sets.where("machineId").equals(m.id).toArray()).toEqual([expect.objectContaining({ weightKg: 30, dirty: 0 })]);
  });

  it("pulls every row when a page ends on a shared timestamp", async () => {
    const { tables, sb } = fakeServer();
    const stamp = "2030-06-01T12:00:00.000Z";
    tables.habit_logs = Array.from({ length: 1005 }, (_, i) => ({
      user_id: "me",
      habit_id: SEED_IDS.walk,
      day: `2024-01-${String((i % 28) + 1).padStart(2, "0")}`,
      done: true,
      updated_at: stamp,
      server_updated_at: stamp,
    }));
    // Same habit and day would collapse; give each row its own day key via a unique habit id.
    tables.habit_logs = tables.habit_logs.map((r, i) => ({ ...r, habit_id: `h-${i}`, day: "2024-06-01" }));
    await syncOnce(sb);
    expect(await db.habitLogs.count()).toBe(1005);
  });
});
