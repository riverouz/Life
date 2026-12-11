import { describe, expect, it } from "vitest";
import { suitStatus } from "./suit";

const w = (day: string, weightKg: number) => ({ day, weightKg });

describe("suit fitting", () => {
  it("counts down to the fitting", () => {
    expect(suitStatus("2027-03-01", "2027-02-20", [])).toEqual({ phase: "before", inDays: 9 });
  });
  it("compares today's weight with the fitting", () => {
    const log = [w("2027-02-27", 90), w("2027-03-05", 91.2), w("2027-03-10", 87.6)];
    expect(suitStatus("2027-03-01", "2027-03-10", log)).toMatchObject({ phase: "after", atKg: 90, nowKg: 87.6, delta: -2.4, ok: false });
    expect(suitStatus("2027-03-01", "2027-03-06", log.slice(0, 2))).toMatchObject({ delta: 1.2, ok: true });
  });
  it("uses a weight just after the fitting when none came before", () => {
    expect(suitStatus("2027-03-01", "2027-03-02", [w("2027-03-02", 88)])).toMatchObject({ atKg: 88, delta: 0, ok: true });
    expect(suitStatus("2027-03-01", "2027-03-02", [])).toMatchObject({ atKg: null, delta: null, ok: true });
  });
});
