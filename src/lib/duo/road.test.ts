import { describe, expect, it } from "vitest";
import { walked } from "./road";
describe("the road to a goal", () => {
  it("starts at the bottom, ends under the arch, and never goes past it", () => {
    expect(walked(0).y).toBeCloseTo(470, 0);
    expect([walked(1).x, walked(1).y].map(Math.round)).toEqual([192, 100]);
    expect(walked(3)).toEqual(walked(1));
    expect(walked(-1)).toEqual(walked(0));
  });
  it("only ever climbs", () => {
    const ys = [0, 0.1, 0.25, 0.4, 0.5, 0.6, 0.75, 0.9, 1].map((s) => walked(s).y);
    expect([...ys].sort((a, b) => b - a)).toEqual(ys);
  });
});
