import { describe, expect, it } from "vitest";
import { bodyAt, constellation, skyAt } from "./HomeHero";

describe("living sky", () => {
  it("follows the clock", () => {
    expect(skyAt(6)).toBe("dawn");
    expect(skyAt(12)).toBe("day");
    expect(skyAt(17)).toBe("dusk");
    expect(skyAt(23)).toBe("night");
  });
  it("puts the sun high at noon and low at the edges, the moon at night", () => {
    const noon = bodyAt(12, 0);
    expect(noon.sun).toBe(true);
    expect(noon.x).toBeCloseTo(50);
    expect(noon.y).toBeLessThan(bodyAt(7, 0).y);
    expect(bodyAt(0, 0).sun).toBe(false);
    expect(bodyAt(0, 0).x).toBeCloseTo(50);
  });
  it("lays one star per item inside the scene", () => {
    expect(constellation(0)).toEqual([]);
    expect(constellation(1)[0].x).toBe(180);
    const pts = constellation(12);
    expect(pts).toHaveLength(12);
    for (const p of pts) {
      expect(p.x).toBeGreaterThanOrEqual(0);
      expect(p.x).toBeLessThanOrEqual(360);
      expect(p.y).toBeGreaterThanOrEqual(0);
      expect(p.y).toBeLessThanOrEqual(130);
    }
  });
});
