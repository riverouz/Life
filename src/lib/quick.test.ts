import { describe, expect, it } from "vitest";
import { logFromLink } from "./log";
import { cleanQuick, mergeQuick } from "./quick";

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
  it("sends the widget, reminders and older links to their place in the log", () => {
    expect(logFromLink("weight")).toEqual({ at: "weight" });
    expect(logFromLink("meals")).toEqual({ at: "food" });
    expect(logFromLink("note")).toEqual({ at: "journal" });
    expect(logFromLink("checkin")).toEqual({ at: null });
    expect(logFromLink("settings")).toBe(null);
    expect(logFromLink("constructor")).toBe(null);
  });
});
