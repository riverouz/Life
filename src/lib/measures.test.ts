import { describe, expect, it } from "vitest";
import { measureChange } from "./measures";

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
