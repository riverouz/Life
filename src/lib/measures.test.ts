import { describe, expect, it } from "vitest";
import { measureChange, navyBodyFat } from "./measures";

describe("body measurements", () => {
  it("compares the latest number with the first, skipping days without it", () => {
    const logs = [
      { day: "2027-01-10", data: { chest: 104.5 } },
      { day: "2026-12-01", data: { chest: 108, arm: 36 } },
      { day: "2026-12-20", data: { arm: 35.5 } },
    ];
    expect(measureChange(logs, "chest")).toEqual({ now: 104.5, delta: -3.5 });
    expect(measureChange(logs, "arm")).toEqual({ now: 35.5, delta: -0.5 });
    expect(measureChange(logs, "neck")).toBeNull();
  });
});

describe("navyBodyFat", () => {
  it("estimates body fat from waist, neck and height", () => {
    const bf = navyBodyFat(105, 42, 177)!;
    expect(bf).toBeGreaterThan(25);
    expect(bf).toBeLessThan(32);
    expect(navyBodyFat(90, 42, 177)!).toBeLessThan(bf);
  });
  it("refuses numbers that can't be right", () => {
    expect(navyBodyFat(40, 42, 177)).toBeNull();
    expect(navyBodyFat(100, 0, 177)).toBeNull();
    expect(navyBodyFat(100, 40, 50)).toBeNull();
  });
});
