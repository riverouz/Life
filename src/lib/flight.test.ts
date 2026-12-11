import { describe, expect, it } from "vitest";
import { flightPath, flightPoint, flightProgress, FLIGHT_W } from "./flight";

describe("flight path", () => {
  it("starts low on one side and ends high on the other", () => {
    const a = flightPoint(0);
    const b = flightPoint(1);
    expect(a.x).toBeLessThan(b.x);
    expect(a.y).toBeGreaterThan(b.y);
    expect(b.x).toBeLessThanOrEqual(FLIGHT_W);
  });
  it("clamps progress", () => {
    expect(flightProgress(-3, 100)).toBe(0);
    expect(flightProgress(50, 100)).toBe(0.5);
    expect(flightProgress(150, 100)).toBe(1);
    expect(flightProgress(5, 0)).toBe(1);
  });
  it("draws nothing for an empty stretch", () => {
    expect(flightPath(0.5, 0.5)).toBe("");
    expect(flightPath(0, 1).startsWith("M")).toBe(true);
  });
});
