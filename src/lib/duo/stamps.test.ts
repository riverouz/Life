import { describe, expect, it } from "vitest";
import { edge, lookOfGoal, newStamp, stampDays, stampId, stampsOf, toneOfGoal } from "./stamps";
import type { Goal } from "./types";

const TZ = "Asia/Baghdad";
const goal = (id: string, p: Partial<Goal> = {}): Goal => ({ id, title: "goal.walk", unit: "unit.km", target: 100, created_by: "a", created_at: "2026-12-01T10:00:00Z", done_at: null, gone_at: null, ...p });

describe("stamps", () => {
  it("come from every goal that was reached, the newest first, on the day it was in Baghdad", () => {
    const got = stampsOf([goal("a", { done_at: "2026-12-10T10:00:00Z" }), goal("b"), goal("c", { done_at: "2026-12-20T22:30:00Z" }), goal("d", { done_at: "2026-12-21T10:00:00Z", gone_at: "2026-12-22T10:00:00Z" })], TZ);
    expect(got.map((s) => [s.goal.id, s.day])).toEqual([["c", "2026-12-21"], ["a", "2026-12-10"]]);
    expect(stampDays(got[1], TZ)).toBe(10);
  });
  it("is news for a few days, until it was looked at", () => {
    const list = stampsOf([goal("a", { done_at: "2026-12-20T10:00:00Z" })], TZ);
    expect(newStamp(list, [], "2026-12-23")?.goal.id).toBe("a");
    expect(newStamp(list, [stampId("a")], "2026-12-20")).toBeNull();
    expect(newStamp(list, [], "2026-12-24")).toBeNull();
  });
  it("has a picture for each ready goal, and a colour that stays for one of their own", () => {
    expect([lookOfGoal({ title: "goal.cook" }), lookOfGoal({ title: "نمشي معًا" }), lookOfGoal({ title: "goal.fly" })]).toEqual(["cook", "own", "own"]);
    expect(toneOfGoal({ id: "abc" })).toBe(toneOfGoal({ id: "abc" }));
  });
  it("draws an edge that comes back to where it began", () => {
    let x = 0, y = 0;
    for (const m of edge(120, 150).matchAll(/([la])([^laZ]+)/g)) { const n = m[2].trim().split(/\s+/).map(Number); x += n.at(-2)!; y += n.at(-1)!; }
    expect(Math.abs(x) + Math.abs(y)).toBeLessThan(0.5);
  });
});
