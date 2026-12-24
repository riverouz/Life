import { describe, expect, it } from "vitest";
import { eveningOf, eveningRun, eveningSteps } from "./evening";
import { firstOn, normalizePrefs } from "./prefs";

describe("closing the day", () => {
  it("belongs to the day that was, also after midnight", () => {
    expect(eveningOf("2026-12-24", 19 * 60 + 29)).toBeNull();
    expect(eveningOf("2026-12-24", 19 * 60 + 30)).toBe("2026-12-24");
    expect(eveningOf("2026-12-25", 40)).toBe("2026-12-24");
    expect(eveningOf("2026-12-25", 4 * 60)).toBeNull();
  });
  it("asks only what isn't there yet", () => {
    expect(eveningSteps({ open: 2, waterShort: false, showMood: true, mood: null })).toEqual(["left", "mood", "tomorrow", "end"]);
    expect(eveningSteps({ open: 0, waterShort: true, showMood: true, mood: 4 })).toEqual(["left", "tomorrow", "end"]);
    expect(eveningSteps({ open: 0, waterShort: false, showMood: false, mood: null })).toEqual(["tomorrow", "end"]);
  });
  it("counts evenings in a row and forgives the one still ahead", () => {
    const on = (...days: string[]) => days.map((day) => ({ day, deleted: false }));
    expect(eveningRun(on("2026-12-22", "2026-12-23"), "2026-12-24")).toBe(2);
    expect(eveningRun(on("2026-12-22", "2026-12-23", "2026-12-24"), "2026-12-24")).toBe(3);
    expect(eveningRun(on("2026-12-22"), "2026-12-24")).toBe(0);
  });
});

describe("what comes first", () => {
  it("leads from its first day to its last", () => {
    const first = { id: "h1", from: "2026-12-25", to: "2026-12-31" };
    expect(firstOn(first, "2026-12-24")).toBeNull();
    expect(firstOn(first, "2026-12-25")).toBe("h1");
    expect(firstOn(first, "2027-01-01")).toBeNull();
    expect(firstOn(null, "2026-12-25")).toBeNull();
  });
  it("survives odd things in storage", () => {
    expect(normalizePrefs({ first: { id: "a", from: "x", to: "2026-12-25" } }).first).toBeNull();
    expect(normalizePrefs({ first: 3 }).first).toBeNull();
    expect(normalizePrefs({ first: { id: "a", from: "2026-12-25", to: "2026-12-25" } }).first).toEqual({ id: "a", from: "2026-12-25", to: "2026-12-25" });
  });
});
