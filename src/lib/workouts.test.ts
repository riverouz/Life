import { describe, expect, it } from "vitest";
import { addDays } from "./dates";
import type { WorkoutSet } from "./db";
import { isRecordToday, lastSessionBefore, prefill, sessionsFor, summarize, topWeight, volumeKg, weekGym, workoutDays } from "./workouts";

const T = "2026-12-10";
let n = 0;
const set = (day: string, v: Partial<WorkoutSet>, machineId = "press"): WorkoutSet => ({
  id: `s${++n}`, day, machineId, at: `${day}T10:00:${String(n).padStart(2, "0")}Z`,
  reps: null, weightKg: null, minutes: null, deleted: false, updatedAt: "", dirty: 0, ...v,
});

describe("summarize", () => {
  it("reads like a gym notebook", () => {
    const same = [set(T, { reps: 10, weightKg: 30 }), set(T, { reps: 10, weightKg: 30 }), set(T, { reps: 10, weightKg: 30 })];
    expect(summarize(same, "strength")).toBe("3 × 10 @ 30 kg");
    expect(summarize([set(T, { reps: 10, weightKg: 32.5 }), set(T, { reps: 8, weightKg: 32.5 })], "strength")).toBe("32.5 kg × 10, 8");
    expect(summarize([set(T, { reps: 10, weightKg: 30 }), set(T, { reps: 6, weightKg: 35 })], "strength")).toBe("30×10 · 35×6");
    expect(summarize([set(T, { reps: 15, weightKg: 0 }), set(T, { reps: 15, weightKg: 0 })], "strength")).toBe("2 × 15 @ bodyweight");
    expect(summarize([set(T, { minutes: 10 }), set(T, { minutes: 12.5 })], "cardio")).toBe("22.5 min");
  });
  it("speaks Arabic too", () => {
    expect(summarize([set(T, { reps: 15, weightKg: 0 }), set(T, { reps: 15, weightKg: 0 })], "strength", "ar")).toBe("2 × 15 @ وزن الجسم");
    expect(summarize([set(T, { minutes: 20 })], "cardio", "ar")).toBe("20 دقيقة");
  });
  it("ignores deleted sets", () => {
    expect(summarize([set(T, { reps: 10, weightKg: 30, deleted: true })], "strength")).toBe("");
    expect(topWeight([set(T, { weightKg: 50, deleted: true }), set(T, { weightKg: 40 })])).toBe(40);
    expect(volumeKg([set(T, { weightKg: 40, reps: 10 }), set(T, { weightKg: 0, reps: 12 }), set(T, { weightKg: 20, reps: 8, deleted: true })])).toBe(400);
  });
});

describe("sessions + prefill", () => {
  const prev = addDays(T, -3);
  const sets = [
    set(addDays(T, -7), { reps: 10, weightKg: 30 }),
    set(prev, { reps: 12, weightKg: 32.5 }),
    set(prev, { reps: 13, weightKg: 32.5 }),
    set(T, { reps: 9, weightKg: 20 }, "other"),
  ];

  it("groups by day, newest first, per machine", () => {
    const s = sessionsFor(sets, "press");
    expect(s.map((x) => x.day)).toEqual([prev, addDays(T, -7)]);
    expect(workoutDays(sets)).toEqual(new Set([addDays(T, -7), prev, T]));
  });

  it("prefills from last session and nudges +2.5 kg after 12+ reps on every set", () => {
    const p = prefill(sessionsFor(sets, "press"), "strength", T);
    expect(p).toMatchObject({ weightKg: 32.5, reps: 13 });
    expect(p.hint).toMatchObject({ weightKg: 35 });
  });

  it("doesn't nudge mid-session, first time, or when reps fell short", () => {
    const withToday = [...sets, set(T, { reps: 12, weightKg: 35 })];
    const mid = prefill(sessionsFor(withToday, "press"), "strength", T);
    expect(mid.weightKg).toBe(35);
    expect(mid.hint).toBeUndefined();
    expect(prefill([], "strength", T)).toEqual({ weightKg: 20, reps: 10, minutes: 15 });
    const short = [set(prev, { reps: 12, weightKg: 30 }), set(prev, { reps: 9, weightKg: 30 })];
    expect(prefill(sessionsFor(short, "press"), "strength", T).hint).toBeUndefined();
  });

  it("picks the latest day before today for a repeat", () => {
    const last = lastSessionBefore(sets, T);
    expect(last?.day).toBe(prev);
    expect(last?.sets).toHaveLength(2);
    expect(lastSessionBefore(sets, addDays(T, -8))).toBeNull();
  });

  it("nudges cardio by 5 minutes after a 20+ minute session", () => {
    const bike = [set(prev, { minutes: 20 }, "bike")];
    expect(prefill(sessionsFor(bike, "bike"), "cardio", T).hint).toMatchObject({ minutes: 25 });
  });

  it("marks a record only when today beats an earlier day", () => {
    const sessions = sessionsFor(
      [set(prev, { weightKg: 40, reps: 8 }), set(T, { weightKg: 42.5, reps: 6 })],
      "press",
    );
    expect(isRecordToday(sessions, T)).toBe(true);
    expect(isRecordToday(sessionsFor([set(T, { weightKg: 100, reps: 1 })], "press"), T)).toBe(false);
  });
});

describe("weekGym", () => {
  it("ignores a session on a day that is not a gym day", () => {
    const sunday = "2026-12-06";
    const monday = "2026-12-07";
    const trained = new Set([sunday]);
    const open = weekGym(T, trained, "", 3);
    expect(open.done).toBe(1);
    expect(open.goal).toBe(3);
    const named = weekGym(T, trained, "61", 3); // Saturday and Monday
    expect(named.goal).toBe(2);
    expect(named.done).toBe(0);
    expect(weekGym(T, new Set([monday]), "61", 3).done).toBe(1);
  });
});
