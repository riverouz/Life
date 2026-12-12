import { describe, expect, it } from "vitest";
import { addDays, type Day } from "./dates";
import { journeyX, pace, type PaceInput } from "./pace";
import { withAverage } from "./weightTrend";

const today = "2026-12-12" as Day;
const logs = (from: number, kgAt: (k: number) => number, n = 28) =>
  withAverage(Array.from({ length: n }, (_, k) => ({ day: addDays(today, -(n - 1) + k), weightKg: kgAt(k) }) as never));

const base: PaceInput = {
  points: [],
  startKg: 100,
  goalKg: 85,
  journeyStart: "2026-09-01",
  wedding: "2027-06-01",
  today,
  sleep: new Map(),
  habitsOn: () => null,
};

describe("wedding pace", () => {
  it("says it's too early with nothing logged", () => {
    expect(pace(base).verdict).toBe("early");
  });

  it("is on pace when the trend reaches the goal and sleep and habits hold", () => {
    const sleep = new Map(Array.from({ length: 14 }, (_, k) => [addDays(today, -k), 7.5] as const));
    const p = pace({ ...base, points: logs(0, (k) => 96 - k * 0.1), sleep, habitsOn: () => 0.9 });
    expect(p.weight?.projectedKg).not.toBeNull();
    expect(p.sleep?.level).toBe("good");
    expect(p.habits?.level).toBe("good");
    expect(["on", "ahead"]).toContain(p.verdict);
  });

  it("needs a push when the scale is behind and sleep is short", () => {
    const sleep = new Map(Array.from({ length: 14 }, (_, k) => [addDays(today, -k), 5] as const));
    const p = pace({ ...base, points: logs(0, () => 100), sleep, habitsOn: () => 0.3 });
    expect(p.weight?.status).toBe("behind");
    expect(p.weight?.projectedKg).toBeNull();
    expect(p.verdict).toBe("behind");
  });

  it("is close when the scale is fine but habits slip", () => {
    const p = pace({ ...base, points: logs(0, (k) => 96 - k * 0.1), habitsOn: () => 0.2 });
    expect(p.verdict).toBe("close");
  });

  it("places dates along the journey", () => {
    expect(journeyX("2026-09-01", "2026-09-01", "2027-06-01")).toBe(0);
    expect(journeyX("2027-07-01", "2026-09-01", "2027-06-01")).toBe(1);
  });
});
