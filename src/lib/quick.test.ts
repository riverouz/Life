import { describe, expect, it } from "vitest";
import { cleanQuick, isQuickSheet, mergeQuick } from "./quick";

describe("quick logs from outside the app", () => {
  it("keeps only well-formed logs", () => {
    expect(
      cleanQuick([
        { kind: "water", day: "2026-12-19", n: 1 },
        { kind: "water", day: "19-12-2026", n: 1 },
        { kind: "water", day: "2026-12-19", n: 99 },
        { kind: "habit", day: "2026-12-19", habitId: "h1" },
        { kind: "habit", day: "2026-12-19" },
        "junk",
      ]),
    ).toEqual([
      { kind: "water", day: "2026-12-19", n: 1 },
      { kind: "habit", day: "2026-12-19", habitId: "h1" },
    ]);
    expect(cleanQuick(null)).toEqual([]);
  });
  it("adds up water per day and counts a habit once", () => {
    expect(
      mergeQuick([
        { kind: "water", day: "2026-12-19", n: 1 },
        { kind: "water", day: "2026-12-19", n: 2 },
        { kind: "habit", day: "2026-12-19", habitId: "h1" },
        { kind: "habit", day: "2026-12-19", habitId: "h1" },
      ]),
    ).toEqual([
      { kind: "water", day: "2026-12-19", n: 3 },
      { kind: "habit", day: "2026-12-19", habitId: "h1" },
    ]);
  });
  it("knows which sheets can be opened from outside", () => {
    expect(isQuickSheet("checkin")).toBe(true);
    expect(isQuickSheet("settings")).toBe(false);
  });
});
