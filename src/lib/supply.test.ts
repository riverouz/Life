import { describe, expect, it } from "vitest";
import { readStock, servingsLeft } from "./supply";

describe("supply", () => {
  it("counts down from the day it was counted", () => {
    const taken = new Set(["2026-12-01", "2026-12-05", "2026-12-06", "2026-12-07"]);
    expect(servingsLeft({ count: 30, since: "2026-12-05" }, taken)).toBe(27);
    expect(servingsLeft({ count: 2, since: "2026-12-01" }, taken)).toBe(0);
    expect(servingsLeft({ count: 10, since: "2026-12-05" }, undefined)).toBe(10);
  });
  it("reads only sensible saved stock", () => {
    expect(readStock({ count: 60, since: "2026-12-11" })).toEqual({ count: 60, since: "2026-12-11" });
    expect(readStock({ count: 0, since: "2026-12-11" })).toBeNull();
    expect(readStock({ count: 5, since: "soon" })).toBeNull();
    expect(readStock(undefined)).toBeNull();
  });
});
