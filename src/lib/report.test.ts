import { describe, expect, it } from "vitest";
import { weekReport } from "./report";

describe("weekReport", () => {
  const base = { start: "2026-12-05", sleep: new Map(), moods: new Map(), water: new Map(), weights: [], workoutDays: new Set<string>(), cravingsWon: 0, journalCount: 0 };
  it("is empty-safe", () => {
    expect(weekReport(base)).toMatchObject({ sleepAvg: null, moodAvg: null, weightDelta: null, waterDays: 0, workouts: 0 });
  });
  it("sums up a week and ignores days outside it", () => {
    const r = weekReport({
      ...base,
      sleep: new Map([["2026-12-05", 8], ["2026-12-06", 7], ["2026-12-12", 3]]),
      moods: new Map([["2026-12-05", 4], ["2026-12-07", 5]]),
      water: new Map([["2026-12-05", { count: 8, goal: 8 }], ["2026-12-06", { count: 3, goal: 8 }]]),
      weights: [{ day: "2026-12-05", weightKg: 104.5 }, { day: "2026-12-11", weightKg: 103.7 }, { day: "2026-12-13", weightKg: 90 }],
      workoutDays: new Set(["2026-12-06", "2026-12-08", "2026-12-20"]),
      cravingsWon: 2,
    });
    expect(r.sleepAvg).toBe(7.5);
    expect(r.moodAvg).toBe(4.5);
    expect(r.waterDays).toBe(1);
    expect(r.workouts).toBe(2);
    expect(r.weightDelta).toBe(-0.8);
    expect(r.cravingsWon).toBe(2);
  });
});
