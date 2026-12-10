import { describe, expect, it } from "vitest";
import { addDays } from "./dates";
import type { WeightLog } from "./db";
import { projectWeight, withAverage } from "./weightTrend";

const T = "2026-12-10";
const W = "2027-03-27";
const logs = (perDay: number, days = 28, every = 2): WeightLog[] =>
  Array.from({ length: Math.floor(days / every) + 1 }, (_, i) => {
    const d = days - i * every;
    return { day: addDays(T, -d), weightKg: 105 + perDay * (days - d), deleted: false, updatedAt: "", dirty: 0 };
  });

describe("projectWeight", () => {
  it("projects a steady loss to the wedding day", () => {
    const p = projectWeight(withAverage(logs(-0.1)), T, W)!;
    expect(p.perWeek).toBeCloseTo(-0.7, 1);
    // ~102.2 kg today, 107 days to go at −0.1 kg/day
    expect(p.projected).toBeGreaterThan(91);
    expect(p.projected).toBeLessThan(93);
  });

  it("stops at the goal and says when it gets there", () => {
    const p = projectWeight(withAverage(logs(-0.1)), T, W, 95)!;
    expect(p.projected).toBe(95);
    // The 7-day average sits ~102.6, so ~7.6 kg to go at ~0.093 kg/day: early March
    expect(p.reachesFloorOn! >= "2027-02-25" && p.reachesFloorOn! <= "2027-03-07").toBe(true);
  });

  it("stays silent when the trend is flat or up", () => {
    expect(projectWeight(withAverage(logs(0)), T, W)).toBeNull();
    expect(projectWeight(withAverage(logs(0.05)), T, W)).toBeNull();
  });

  it("needs at least two weeks of data", () => {
    expect(projectWeight(withAverage(logs(-0.1, 10)), T, W)).toBeNull();
  });
});
