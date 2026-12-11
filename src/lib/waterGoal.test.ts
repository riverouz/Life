import { describe, expect, it } from "vitest";
import { suggestedLitres, unitsFor } from "./waterGoal";

describe("water goal from weight", () => {
  it("is about 35 ml per kg", () => {
    expect(suggestedLitres(90)).toBe(3.2);
    expect(suggestedLitres(100)).toBe(3.5);
  });
  it("stays between 2 and 4.5 litres", () => {
    expect(suggestedLitres(45)).toBe(2);
    expect(suggestedLitres(160)).toBe(4.5);
  });
  it("ignores a weight that can't be right", () => {
    expect(suggestedLitres(NaN)).toBeNull();
    expect(suggestedLitres(5)).toBeNull();
  });
  it("turns litres into glasses or bottles", () => {
    expect(unitsFor(3.2, 250)).toBe(13);
    expect(unitsFor(3.2, 750)).toBe(4);
    expect(unitsFor(3, 0)).toBe(8);
  });
});
