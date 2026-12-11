import { describe, expect, it } from "vitest";
import { beforeAfter, fitSize } from "./photoSize";

describe("photo sizing", () => {
  it("shrinks the long side and never upscales", () => {
    expect(fitSize(4000, 3000, 1280)).toEqual({ w: 1280, h: 960 });
    expect(fitSize(3000, 4000, 1280)).toEqual({ w: 960, h: 1280 });
    expect(fitSize(800, 600, 1280)).toEqual({ w: 800, h: 600 });
    expect(fitSize(0, 10, 1280)).toEqual({ w: 0, h: 0 });
  });
  it("pairs the first and latest photo of one pose", () => {
    const p = [
      { tag: "front", day: "2026-12-20" },
      { tag: "side", day: "2026-12-01" },
      { tag: "front", day: "2026-12-01" },
      { tag: "front", day: "2027-01-10" },
    ];
    expect(beforeAfter(p, "front")).toEqual({ before: p[2], after: p[3] });
    expect(beforeAfter(p, "side")).toBeNull();
    expect(beforeAfter([{ tag: "front", day: "2026-12-01" }, { tag: "front", day: "2026-12-01" }], "front")).toBeNull();
  });
});
