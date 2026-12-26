import { describe, expect, it } from "vitest";
import { pickCoachTip } from "./coach";
import { estimate1RM, platesPerSide } from "./platesCalc";
import { parseQuickLog } from "./quickParse";
import { readinessOf } from "./readiness";
import { parseRoutines, ROUTINE_KIND } from "./routines";
import { RANGES, summarize } from "./stats";

describe("Phase 3 engines", () => {
  it("parses English and Iraqi Arabic multi-log lines", () => {
    const en = parseQuickLog("2 water 81.5kg slept 7.5h mood 4");
    expect(en.some((a) => a.kind === "water" && a.glasses === 2)).toBe(true);
    expect(en.some((a) => a.kind === "weight" && a.kg === 81.5)).toBe(true);
    expect(en.some((a) => a.kind === "sleep" && a.hours === 7.5)).toBe(true);
    expect(en.some((a) => a.kind === "mood" && a.level === 4)).toBe(true);

    const ar = parseQuickLog("كاسين ماي وزن 79.2 نوم 6.5");
    expect(ar.some((a) => a.kind === "water" && a.glasses === 2)).toBe(true);
    expect(ar.some((a) => a.kind === "weight" && a.kg === 79.2)).toBe(true);
    expect(ar.some((a) => a.kind === "sleep" && a.hours === 6.5)).toBe(true);
  });

  it("estimates 1RM and barbell plates per side accurately", () => {
    expect(estimate1RM(100, 1)).toBe(100);
    expect(estimate1RM(60, 10)).toBe(80);
    const p = platesPerSide(100);
    expect(p.exact).toBe(true);
    expect(p.plates).toEqual([25, 15]);
    expect(platesPerSide(20).plates).toEqual([]);
  });

  it("scores readiness gently and picks at most one coach tip", () => {
    const hi = readinessOf({ sleepHours: 8, sleepGoal: 7.5, deepMin: 95, remMin: 100, rhrToday: 58, rhrBaseline: 60, mood: 5, energy: 5 });
    expect(hi?.level).toBe("push");
    const lo = readinessOf({ sleepHours: 4.5, sleepGoal: 8, rhrToday: 72, rhrBaseline: 60, mood: 2, energy: 2 });
    expect(lo?.level).toBe("recover");
    expect(readinessOf({ sleepHours: null, sleepGoal: 8 })).toBeNull();

    const tip = pickCoachTip({
      month: 7, hour: 15, ramadan: false, workedOutToday: false, stepsToday: 4000,
      recentSleep: [5, 5.5, 7], sleepGoal: 8, waterCount: 4, waterGoal: 8, longestOpenStreak: 0,
    });
    expect(tip?.id).toBe("sleep-debt");
  });

  it("parses workout routines and summarizes 365-day monthly range", () => {
    const rs = parseRoutines([
      { id: "r1", kind: ROUTINE_KIND, day: null, data: { name: "Push", machineIds: ["m1", "m2"] }, updatedAt: "", deleted: false, dirty: 0 },
      { id: "r2", kind: ROUTINE_KIND, day: null, data: { name: "Deleted", machineIds: [] }, updatedAt: "", deleted: true, dirty: 0 },
    ]);
    expect(rs).toEqual([{ id: "r1", name: "Push", machineIds: ["m1", "m2"] }]);
    expect(RANGES).toContain(365);
    const map = new Map([["2026-12-20", 80], ["2026-11-15", 82]]);
    const sum = summarize("weight", map, "2026-12-25", 365);
    expect(sum.slots.length).toBeGreaterThanOrEqual(10);
    expect(sum.noted).toBe(2);
  });
});
