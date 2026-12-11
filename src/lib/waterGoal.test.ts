import { describe, expect, it } from "vitest";
import { suggestedLitres, unitsFor, waterBehind } from "./waterGoal";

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

describe("waterBehind", () => {
  it("counts glasses behind an 8 AM to 8 PM pace, from two up", () => {
    expect(waterBehind(0, 8, 7)).toBe(0);
    expect(waterBehind(0, 8, 11)).toBe(2);
    expect(waterBehind(1, 8, 11)).toBe(0);
    expect(waterBehind(3, 8, 20)).toBe(5);
    expect(waterBehind(8, 8, 23)).toBe(0);
    expect(waterBehind(0, 0, 14)).toBe(0);
    expect(waterBehind(0, 8, 22)).toBe(0);
  });
});
