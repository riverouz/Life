import { describe, expect, it } from "vitest";
import { bestRun, bigDayOf, cutPlan, cutToday, journeyFacts } from "./bigDay";

const W = "2027-03-01";

describe("haircut plan", () => {
  it("last cut six days out, earlier ones every three weeks, beard two days out", () => {
    const plan = cutPlan(60, W);
    expect(plan.map((s) => [s.kind, s.daysBefore])).toEqual([
      ["cut", 48],
      ["cut", 27],
      ["lastCut", 6],
      ["beard", 2],
    ]);
    expect(plan.find((s) => s.kind === "lastCut")?.day).toBe("2027-02-23");
  });
  it("drops what has passed and what you switched off", () => {
    expect(cutPlan(10, W).map((s) => s.kind)).toEqual(["lastCut", "beard"]);
    expect(cutPlan(10, W, ["haircut"]).map((s) => s.kind)).toEqual(["beard"]);
    expect(cutPlan(1, W)).toEqual([]);
    expect(cutPlan(-1, W)).toEqual([]);
  });
  it("names today's step only on its day", () => {
    expect(cutToday(6, W)?.kind).toBe("lastCut");
    expect(cutToday(27, W)?.kind).toBe("cut");
    expect(cutToday(2, W)?.kind).toBe("beard");
    expect(cutToday(5, W)).toBeNull();
    expect(cutToday(2, W, ["beard"])).toBeNull();
  });
});

describe("big days", () => {
  it("the wedding, its eve and fitting days", () => {
    expect(bigDayOf(W, W, [])).toBe("wedding");
    expect(bigDayOf("2027-02-28", W, [])).toBe("eve");
    expect(bigDayOf("2027-02-10", W, ["2027-02-10"])).toBe("fitting");
    expect(bigDayOf("2027-02-11", W, ["2027-02-10"])).toBeNull();
  });
});

describe("journey story numbers", () => {
  it("longest run of days in a row", () => {
    expect(bestRun([])).toBe(0);
    expect(bestRun(["2027-01-01", "2027-01-02", "2027-01-04", "2027-01-05", "2027-01-06"])).toBe(3);
  });
  it("adds up the journey", () => {
    const f = journeyFacts({
      start: "2026-12-01",
      wedding: W,
      startKg: 95,
      weights: [
        { day: "2026-12-02", weightKg: 94.6 },
        { day: "2027-02-27", weightKg: 88.3 },
      ],
      active: ["2026-11-30", "2026-12-01", "2026-12-02", "2026-12-03", "2027-01-10"],
      workouts: 30,
    });
    expect(f.days).toBe(90);
    expect(f.changeKg).toBe(-6.7);
    expect(f.nowKg).toBe(88.3);
    expect(f.bestRun).toBe(3);
    expect(f.activeDays).toBe(4);
  });
  it("falls back to the first weigh-in with no start weight", () => {
    const f = journeyFacts({ start: "2026-12-01", wedding: W, startKg: 0, weights: [{ day: "2026-12-02", weightKg: 90 }], active: [], workouts: 0 });
    expect(f.startKg).toBe(90);
    expect(f.changeKg).toBe(0);
  });
});
