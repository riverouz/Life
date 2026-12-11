import { describe, expect, it } from "vitest";
import { lastMonth, weekFocus, weekReport } from "./report";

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

describe("lastMonth", () => {
  it("covers the whole of last month in the first three days", () => {
    expect(lastMonth("2027-03-02")).toEqual({ start: "2027-02-01", length: 28, key: "2027-02" });
    expect(lastMonth("2027-01-01")).toEqual({ start: "2026-12-01", length: 31, key: "2026-12" });
    expect(lastMonth("2027-01-04")).toBeNull();
  });

  it("feeds a month-long report", () => {
    const span = lastMonth("2027-01-02")!;
    const r = weekReport({
      start: span.start,
      length: span.length,
      sleep: new Map(),
      moods: new Map(),
      water: new Map(),
      weights: [
        { day: "2026-12-01", weightKg: 104 },
        { day: "2026-12-31", weightKg: 101.5 },
        { day: "2027-01-01", weightKg: 90 },
      ],
      workoutDays: new Set(["2026-12-05", "2026-12-30", "2027-01-01"]),
      cravingsWon: 0,
      journalCount: 0,
    });
    expect(r.weightDelta).toBe(-2.5);
    expect(r.workouts).toBe(2);
  });
});

describe("weekFocus", () => {
  const base = { sleepAvg: 7, sleepScore: 85, waterDays: 6, workouts: 3, moodAvg: null, weightDelta: null, cravingsWon: 0, journalCount: 0 };
  it("names the weakest of sleep, water and the gym", () => {
    expect(weekFocus({ ...base, waterDays: 2 })).toBe("water");
    expect(weekFocus({ ...base, workouts: 1 })).toBe("workouts");
    expect(weekFocus({ ...base, sleepScore: 40 })).toBe("sleep");
  });
  it("says good when all three did well, and nothing with no data", () => {
    expect(weekFocus(base)).toBe("good");
    expect(weekFocus({ ...base, sleepAvg: null, sleepScore: null, waterDays: 0, workouts: 0 })).toBeNull();
  });
});
