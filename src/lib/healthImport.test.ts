import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import { addHabit, addMachine, addStand, deleteSet, ensureSeed, logWeight, SEED_IDS, setSleep, toggleHabit } from "./actions";
import { challengeFor } from "./challenge";
import { addDays } from "./dates";
import { db, logKey } from "./db";
import { applyHealth, readImported, watchDays, watchFat, type HealthBatch } from "./healthImport";

const TZ = "Asia/Baghdad";
const T = "2026-12-10";
const ctx = { tz: TZ, today: T };

const night = (endUtc: string, minutes: number) => ({
  startDate: new Date(Date.parse(endUtc) - minutes * 60_000).toISOString(),
  endDate: endUtc,
  value: minutes,
});

const batch = (b: Partial<HealthBatch>): HealthBatch => ({
  sleep: [],
  workouts: [],
  dailySteps: [],
  hourlySteps: [],
  resting: [],
  weights: [],
  ...b,
});

beforeEach(async () => {
  await Promise.all(db.tables.map((t) => t.clear()));
  await ensureSeed("2026-12-01");
});

describe("applyHealth", () => {
  it("fills sleep, refreshes its own value, and leaves yours alone", async () => {
    await setSleep("2026-12-08", 8); // typed by you
    await applyHealth(batch({ sleep: [night("2026-12-08T04:00:00Z", 390), night("2026-12-09T04:00:00Z", 420)] }), ctx);
    expect((await db.sleep.get("2026-12-08"))?.hours).toBe(8);
    expect((await db.sleep.get("2026-12-09"))?.hours).toBe(7);

    // The watch revises last night (late sync): its own value updates.
    await applyHealth(batch({ sleep: [night("2026-12-09T04:00:00Z", 450)] }), ctx);
    expect((await db.sleep.get("2026-12-09"))?.hours).toBe(7.5);

    // You clear it: it stays cleared.
    await setSleep("2026-12-09", null);
    await applyHealth(batch({ sleep: [night("2026-12-09T04:00:00Z", 450)] }), ctx);
    expect((await db.sleep.get("2026-12-09"))?.hours).toBeNull();
  });

  it("logs watch workouts once, onto matching machines, and respects deletes", async () => {
    const tread = await addMachine({ name: "Treadmill", emoji: "🏃", kind: "cardio" });
    const w = [
      { workoutType: "runningTreadmill", duration: 1200, startDate: "2026-12-09T15:00:00Z", endDate: "", platformId: "run-1" },
      { workoutType: "walking", duration: 900, startDate: "2026-12-09T06:00:00Z", endDate: "", platformId: "walk-1" },
    ];
    expect((await applyHealth(batch({ workouts: w }), ctx)).workouts).toBe(2);
    expect((await applyHealth(batch({ workouts: w }), ctx)).workouts).toBe(0);

    const sets = await db.sets.toArray();
    const machines = await db.machines.toArray();
    expect(sets.find((s) => s.minutes === 20)?.machineId).toBe(tread.id);
    expect(machines.map((m) => m.name).sort()).toEqual(["Treadmill", "Walk"]);

    const walkSet = sets.find((s) => s.minutes === 15)!;
    await deleteSet(walkSet.id);
    await applyHealth(batch({ workouts: w }), ctx);
    expect((await db.sets.get(walkSet.id))?.deleted).toBe(true);
  });

  it("ticks the after-pill walk once, and never again after you untick it", async () => {
    const walk = { workoutType: "walking", duration: 480, startDate: "2026-12-09T09:30:00Z", endDate: "", platformId: "w" }; // 12:30 local
    expect((await applyHealth(batch({ workouts: [walk] }), ctx)).walks).toBe(1);
    const key = logKey(SEED_IDS.walk, "2026-12-09");
    expect((await db.habitLogs.get(key))?.done).toBe(true);

    await toggleHabit(SEED_IDS.walk, "2026-12-09"); // "that wasn't my pill walk"
    await applyHealth(batch({ workouts: [walk] }), ctx);
    expect((await db.habitLogs.get(key))?.done).toBe(false);

    // Days before the habit existed are left alone.
    const early = { ...walk, startDate: "2026-11-20T09:30:00Z", platformId: "old" };
    expect((await applyHealth(batch({ workouts: [early] }), ctx)).walks).toBe(0);
  });

  it("adds scale weigh-ins only on days you didn't log, and keeps steps and heart rate on the side", async () => {
    await logWeight("2026-12-09", 104);
    await logWeight("2026-12-07", 104.5);
    await db.weights.update("2026-12-07", { deleted: true }); // you deleted that one
    const r = await applyHealth(
      batch({
        weights: [
          { value: 103.6, startDate: "2026-12-09T04:00:00Z" },
          { value: 103.2, startDate: "2026-12-10T04:00:00Z" },
          { value: 104.4, startDate: "2026-12-07T04:00:00Z" },
        ],
        dailySteps: [{ value: 7421, startDate: "2026-12-09T21:00:00Z" }],
        resting: [{ value: 62, startDate: "2026-12-10T03:00:00Z" }],
      }),
      ctx,
    );
    expect(r.weights).toBe(2); // the 10th, and the 7th (deleted, never imported: an empty day)
    expect((await db.weights.get("2026-12-09"))?.weightKg).toBe(104);
    expect((await db.weights.get("2026-12-10"))?.weightKg).toBe(103.2);
    expect(await readImported(T)).toMatchObject({ steps: 7421, resting: 62, weight: 103.2 });
  });
});

describe("applyHealth settles items from the watch", () => {
  it("fills the stand-up counter from hours with movement, keeping your own taps", async () => {
    const hrs = [8, 9, 10].map((h) => ({ value: 400, startDate: `2026-12-10T${String(h - 3).padStart(2, "0")}:00:00Z` }));
    await applyHealth(batch({ hourlySteps: hrs }), ctx);
    expect((await db.stands.get(T))?.count).toBe(3);
    await addStand(T, 2);
    await applyHealth(batch({ hourlySteps: hrs }), ctx);
    expect((await db.stands.get(T))?.count).toBe(5);
  });
  it("ticks wake-up and bedtime habits from your sleep, but not one you unticked", async () => {
    const wake = await addHabit({ name: "Wake up by 7", emoji: "⏰", kind: "habit", remindAt: "07:00" }, "2026-12-01");
    const bed = await addHabit({ name: "In bed by midnight", emoji: "🛏️", kind: "habit" }, "2026-12-01");
    const phone = await addHabit({ name: "No phone in bed", emoji: "📵", kind: "habit" }, "2026-12-01");
    // Asleep 23:40 Dec 9 to 06:50 Dec 10, Baghdad time.
    const s = { startDate: "2026-12-09T20:40:00Z", endDate: "2026-12-10T03:50:00Z", value: 430 };
    const r = await applyHealth(batch({ sleep: [s] }), ctx);
    expect((await db.habitLogs.get(logKey(wake.id, T)))?.done).toBe(true);
    expect((await db.habitLogs.get(logKey(bed.id, "2026-12-09")))?.done).toBe(true);
    expect(await db.habitLogs.get(logKey(phone.id, "2026-12-09"))).toBeUndefined();
    expect(r.ticks).toBeGreaterThanOrEqual(2);
    await toggleHabit(wake.id, T);
    await applyHealth(batch({ sleep: [s] }), ctx);
    expect((await db.habitLogs.get(logKey(wake.id, T)))?.done).toBe(false);
    expect(await readImported(T)).toMatchObject({ wake: "06:50" });
  });
  it("ticks the same-wake-up challenge without a tap", async () => {
    let day = T;
    while (challengeFor(day).challenge.id !== "early") day = addDays(day, -7);
    const end = new Date(Date.parse(`${day}T04:05:00Z`)).toISOString(); // 07:05 Baghdad
    await applyHealth(batch({ sleep: [night(end, 420)] }), { tz: TZ, today: day });
    const e = await db.entries.get(`challenge-${challengeFor(day).weekStart}`);
    expect(e?.data.days).toEqual([day]);
  });
});

describe("applyHealth keeps distance, blood oxygen and body fat", () => {
  it("remembers them on the day and lists body fat in order", async () => {
    await applyHealth(
      batch({
        distance: [{ value: 5200, startDate: "2026-12-10T05:00:00Z" }],
        oxygen: [{ value: 96, startDate: "2026-12-10T01:00:00Z" }],
        bodyFat: [{ value: 25.3, startDate: "2026-12-08T05:00:00Z" }, { value: 24.8, startDate: "2026-12-10T05:00:00Z" }],
      }),
      ctx,
    );
    expect(await readImported(T)).toMatchObject({ km: 5.2, spo2: 96, fat: 24.8 });
    expect(await watchFat()).toEqual([
      { day: "2026-12-08", pct: 25.3 },
      { day: "2026-12-10", pct: 24.8 },
    ]);
    const days = await watchDays("2026-12-09");
    expect([...days.keys()]).toEqual(["2026-12-10"]);
    expect(days.get("2026-12-10")).toMatchObject({ km: 5.2 });
  });
});
