import { describe, expect, it } from "vitest";
import { weekGrid, weekPercent, weekShare } from "./weekGrid";

const end = "2026-12-23";
const g = weekGrid(end, {
  habits: (d) => (d === "2026-12-20" ? null : d === end ? 0.5 : 1),
  water: new Map([[end, { count: 4, goal: 8 }], ["2026-12-22", { count: 11, goal: 8 }], ["2026-12-21", { count: 0, goal: 8 }]]),
  sleep: new Map([[end, 7.25], ["2026-12-22", 3.5]]),
  gym: new Set(["2026-12-22"]),
});

describe("the week in dots", () => {
  it("doesn't hold an unfinished today against the week, and counts it once it's done", () => {
    expect(weekPercent(g.rows.habits)).toBe(92);
    expect(weekShare(g, end)).toBe(100);
    expect(weekShare(g, "2026-12-30")).toBe(92);
    expect(weekShare({ days: [end], rows: { habits: [1] } }, end)).toBe(100);
    expect(weekShare({ days: [end], rows: { habits: [0.2] } }, end)).toBeNull();
  });
  it("ends on the day asked for and holds seven", () => {
    expect(g.days).toHaveLength(7);
    expect([g.days[0], g.days[6]]).toEqual(["2026-12-17", end]);
  });
  it("fills by how much of the day's aim was reached, never past full", () => {
    expect(g.rows.water.slice(4)).toEqual([null, 1, 0.5]);
    expect(g.rows.sleep.slice(5)).toEqual([0.5, 1]);
    expect(g.rows.gym.slice(5)).toEqual([1, null]);
  });
  it("tells nothing due from nothing done", () => {
    expect(g.rows.habits[3]).toBeNull();
    expect(weekPercent(g.rows.habits)).toBe(92);
    expect(weekPercent([null, null])).toBeNull();
  });
});
