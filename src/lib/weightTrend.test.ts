import { describe, expect, it } from "vitest";
import { addDays, type Day } from "./dates";
import type { WeightLog } from "./db";
import { lostAsThing, plateau, plateauTip, projectWeight, withAverage } from "./weightTrend";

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

describe("plateau", () => {
  const logs = (from: Day, kgs: number[], step = 3): WeightLog[] =>
    kgs.map((kg, i) => ({ day: addDays(from, i * step), weightKg: kg }) as WeightLog);
  const today = "2026-12-20" as Day;

  it("spots two flat weeks", () => {
    const p = withAverage(logs("2026-12-02" as Day, [90, 90.2, 89.9, 90.1, 90, 90.1, 90]));
    expect(plateau(p, today, 80)).toEqual({ days: 18, from: "2026-12-02" });
  });
  it("can speak up after ten flat days for the Today note", () => {
    const p = withAverage(logs("2026-12-08" as Day, [90, 90.1, 89.9, 90, 90.1], 3));
    expect(plateau(p, today, 80)).toBeNull();
    expect(plateau(p, today, 80, 10)).toEqual({ days: 12, from: "2026-12-08" });
  });
  it("suggests one change from the weakest part of the week", () => {
    expect(plateauTip([{ id: "move", value: 0.4 }, { id: "sleep", value: 0.5 }])).toBe("walk");
    expect(plateauTip([{ id: "move", value: 0.8 }, { id: "sleep", value: 0.5 }])).toBe("sleep");
    expect(plateauTip([{ id: "move", value: 0.8 }, { id: "sleep", value: 0.9 }])).toBe("dinner");
    expect(plateauTip([])).toBe("dinner");
  });
  it("stays quiet while the trend still moves", () => {
    const p = withAverage(logs("2026-12-02" as Day, [92, 91.5, 91, 90.5, 90, 89.5, 89]));
    expect(plateau(p, today, 80)).toBeNull();
  });
  it("needs enough weigh-ins and a recent one", () => {
    expect(plateau(withAverage(logs("2026-12-10" as Day, [90, 90, 90])), today, 80)).toBeNull();
    expect(plateau(withAverage(logs("2026-11-20" as Day, [90, 90, 90, 90, 90], 4)), today, 80)).toBeNull();
  });
  it("is not a plateau at the goal", () => {
    const p = withAverage(logs("2026-12-02" as Day, [80, 80.2, 79.9, 80.1, 80, 80.1, 80]));
    expect(plateau(p, today, 80)).toBeNull();
  });
});

describe("lostAsThing", () => {
  it("picks the biggest thing that fits", () => {
    expect(lostAsThing(0.6)).toBeNull();
    expect(lostAsThing(1)).toBe(1);
    expect(lostAsThing(4.9)).toBe(3);
    expect(lostAsThing(7.2)).toBe(7);
    expect(lostAsThing(31)).toBe(20);
  });
});
