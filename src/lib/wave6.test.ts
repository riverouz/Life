import { describe, expect, it } from "vitest";
import { sortDump } from "./brainDump";
import { prependJarNote } from "./duo/worldSync";
import { filterSpotlightHits, stepSpotlightIndex } from "./spotlight";
import { slotRangeSpread } from "./stats";

describe("Wave 6 helpers", () => {
  it("filters Spotlight hits by category, folded bilingual query, and default caps", () => {
    const sample = Array.from({ length: 30 }, (_, i) => ({
      cat: (i % 2 === 0 ? "places" : "games") as "places" | "games",
      title: i === 27 ? "ماي الهدوء" : `Item ${i}`,
      sub: i % 2 === 0 ? "Go to" : "Game",
    }));
    expect(filterSpotlightHits(sample, "", "all")).toHaveLength(14);
    expect(filterSpotlightHits(sample, "", "games")).toHaveLength(15);
    expect(filterSpotlightHits(sample, "الهدوء", "all").map((x) => x.title)).toEqual(["ماي الهدوء"]);
    expect(filterSpotlightHits(sample, "Item", "places").length).toBeLessThanOrEqual(24);
  });

  it("wraps Spotlight keyboard cursor cleanly", () => {
    expect(stepSpotlightIndex(-1, 0, 1)).toBe(-1);
    expect(stepSpotlightIndex(-1, 4, 1)).toBe(0);
    expect(stepSpotlightIndex(-1, 4, -1)).toBe(3);
    expect(stepSpotlightIndex(3, 4, 1)).toBe(0);
    expect(stepSpotlightIndex(0, 4, -1)).toBe(3);
  });

  it("deduplicates Love Jar notes by id or whitespace-normalized body", () => {
    const a = { id: "1", body: "Always make   tea together", by: "Me", at: "2026-12-27T10:00:00Z" };
    const dupBody = { id: "2", body: "Always make tea together", by: "Partner", at: "2026-12-27T11:00:00Z" };
    const dupId = { id: "1", body: "Different note", by: "Partner", at: "2026-12-27T12:00:00Z" };
    const blank = { id: "3", body: "   ", by: "Me", at: "2026-12-27T12:00:00Z" };
    const fresh = { id: "4", body: "Morning walk by the river", by: "Me", at: "2026-12-27T13:00:00Z" };
    expect(prependJarNote([a], dupBody)).toEqual([a]);
    expect(prependJarNote([a], dupId)).toEqual([a]);
    expect(prependJarNote([a], blank)).toEqual([a]);
    expect(prependJarNote([a], fresh)).toEqual([fresh, a]);
  });

  it("computes slot range spread only when at least two finite slots exist", () => {
    expect(slotRangeSpread([])).toBeNull();
    expect(slotRangeSpread([{ from: "2026-12-01", to: "2026-12-01", value: 7 }])).toBeNull();
    expect(
      slotRangeSpread([
        { from: "2026-12-01", to: "2026-12-01", value: null },
        { from: "2026-12-02", to: "2026-12-02", value: 6.2 },
        { from: "2026-12-03", to: "2026-12-03", value: 8.5 },
        { from: "2026-12-04", to: "2026-12-04", value: 7.1 },
      ]),
    ).toEqual({ min: 6.2, max: 8.5, count: 3 });
  });

  it("parses Tasks.tsx quick-fill scheduling and recurring habit prefixes", () => {
    const taskRes = sortDump("tomorrow 9am Buy flowers", "2026-12-27");
    expect(taskRes).toHaveLength(1);
    expect(taskRes[0].kind).toBe("task");
    if (taskRes[0].kind === "task") {
      expect(taskRes[0].day).toBe("2026-12-28");
      expect(taskRes[0].time).toBe("09:00");
    }
    const habitRes = sortDump("every Monday Stretch", "2026-12-27");
    expect(habitRes).toHaveLength(1);
    expect(habitRes[0].kind).toBe("habit");
  });
});
