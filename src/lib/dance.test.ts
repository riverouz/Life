import { describe, expect, it } from "vitest";
import { danceSummary } from "./dance";

describe("danceSummary", () => {
  it("adds up the week and the total", () => {
    const s = danceSummary(
      [
        { day: "2026-12-11", min: 10 },
        { day: "2026-12-11", min: 5 },
        { day: "2026-12-05", min: 20 },
        { day: "2026-11-01", min: 100 },
      ],
      "2026-12-11",
    );
    expect(s.week).toHaveLength(7);
    expect(s.week[6]).toEqual({ day: "2026-12-11", min: 15 });
    expect(s.week[0]).toEqual({ day: "2026-12-05", min: 20 });
    expect(s.weekMin).toBe(35);
    expect(s.total).toBe(135);
    expect(s.today).toBe(15);
    expect(s.level).toBe(2);
  });
  it("starts at level 0", () => {
    expect(danceSummary([], "2026-12-11").level).toBe(0);
  });
});
