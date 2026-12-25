import { describe, expect, it } from "vitest";
import { addDays, type Day } from "./dates";
import type { Habit } from "./db";
import { STAT_IDS, type StatId } from "./stats";
import { weekTale } from "./weekStory";

const start = "2026-12-19" as Day; // a Saturday
const habit = (id: string, sortOrder: number) => ({ id, name: id, emoji: "⭐", kind: "habit", sortOrder, startDay: "2026-12-01", archived: false, remindAt: null, frequency: "daily", everyN: 1, days: "0123456" }) as unknown as Habit;
const series = (x: Partial<Record<StatId, number[]>>) => Object.fromEntries(STAT_IDS.map((id) => [id, new Map((x[id] ?? []).map((v, i) => [addDays(start, i), v] as const))])) as unknown as Record<StatId, Map<Day, number>>;
const kept = (n: number[]) => new Set(n.map((i) => addDays(start, i)));
const base = { start, away: () => false, habits: [habit("read", 0), habit("walk", 1)], done: new Map([["read", kept([0, 1, 2, 3, 4, 5, 6])], ["walk", kept([0, 3])]]) };

describe("the week's story", () => {
  it("has a page only for what the week holds", () => {
    const x = weekTale({ ...base, today: addDays(start, 6), series: series({ habits: [50, 100, 50, 100, 50, 50, 50], sleep: [7, 8, 6, 7] }) })!;
    expect(x.pages).toEqual(["habits", "star", "nights", "next"]);
    expect(x.star?.h.id).toBe("read");
    expect(x.next.map((k) => [k.h.id, k.kept, k.due])).toEqual([["walk", 2, 6]]);
    expect(x.nights.avg).toBe(7);
  });
  it("doesn't call today's open habit missed, nor count days still ahead", () => {
    const x = weekTale({ ...base, today: addDays(start, 3), done: new Map([["read", kept([0, 1, 2])], ["walk", kept([0])]]), series: series({ habits: [100, 50, 50, 0], steps: [4000, 9000, 6000] }) })!;
    expect([x.star?.kept, x.star?.due]).toEqual([3, 3]);
    expect(x.steps).toMatchObject({ sum: 19000, best: 1 });
    expect(x.habits.v.slice(4)).toEqual([null, null, null]);
  });
  it("tells nothing about an empty week, and of the two of us only when a day was whole", () => {
    expect(weekTale({ ...base, today: addDays(start, 6), done: new Map(), series: series({}) })).toBeNull();
    const s = series({ habits: [50, 50, 50], water: [5, 6, 7] });
    expect(weekTale({ ...base, today: addDays(start, 6), series: s, whole: 2 })!.pages).toContain("two");
    expect(weekTale({ ...base, today: addDays(start, 6), series: s, whole: 0 })!.pages).not.toContain("two");
  });
});
