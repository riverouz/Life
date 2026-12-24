import { describe, expect, it } from "vitest";
import { addDays, type Day } from "./dates";
import type { Habit } from "./db";
import { bedTimes, timeOf } from "./bedTimes";
import { hardest } from "./ease";
import { freshMonth, monthTale, monthToTell, reached } from "./monthStory";
import { findings, notYet, STAT_IDS, type StatId } from "./stats";
import { walk } from "./run";

const start = "2026-12-01" as Day;
const habit = (id: string, o: Partial<Habit> = {}) => ({ id, name: id, emoji: "⭐", kind: "habit", sortOrder: 0, startDay: "2026-10-01", archived: false, remindAt: null, frequency: "daily", everyN: 1, days: "0123456", ...o }) as unknown as Habit;
const series = (x: Partial<Record<StatId, (i: number) => number | null>>, n = 31) => Object.fromEntries(STAT_IDS.map((id) => [id, new Map(Array.from({ length: n }, (_, i) => [addDays(start, i), x[id]?.(i) ?? null] as const).filter((e) => e[1] !== null))])) as unknown as Record<StatId, Map<Day, number>>;
const kept = (n: number, f: (i: number) => boolean, from = start) => new Set(Array.from({ length: n }, (_, i) => i).filter(f).map((i) => addDays(from, i)));
const none = { km: new Map<Day, number>(), away: () => false };

describe("the month's story", () => {
  it("tells last month until the new one has something to tell", () => {
    expect(monthToTell("2027-01-01")).toBe("2026-12-01");
    expect(monthToTell("2027-01-11")).toBe("2026-12-01");
    expect(monthToTell("2027-01-12")).toBe("2027-01-01");
    expect([freshMonth("2027-01-05"), freshMonth("2027-01-06")]).toEqual([true, false]);
  });
  it("has a page only for what the month holds", () => {
    const x = monthTale({ ...none, start, today: "2027-01-02", habits: [habit("read"), habit("walk")], done: new Map([["read", kept(31, (i) => i !== 4)], ["walk", kept(31, (i) => i % 3 === 0)]]), series: series({ habits: (i) => (i % 2 ? 100 : 50), sleep: () => 7, mood: (i) => (i < 7 ? 4 : null) }) })!;
    expect(x.pages).toEqual(["days", "habit", "nights", "next"]);
    expect(x.star).toMatchObject({ kept: 30, due: 31, best: 30 });
    expect(x.habits).toMatchObject({ full: 15 });
    expect(x.next.map((k) => k.h.id)).toEqual(["walk"]);
  });
  it("leaves the days ahead and an open today out", () => {
    const x = monthTale({ ...none, start, today: "2026-12-15", habits: [habit("read")], done: new Map([["read", kept(14, () => true)]]), series: series({ habits: (i) => (i === 14 ? 0 : 100), sleep: () => 8 }) })!;
    expect(x.habits).toMatchObject({ avg: 100, full: 14 });
    expect(x.star).toMatchObject({ kept: 14, due: 14 });
    expect(x.nights.v.filter((v) => v !== null)).toHaveLength(15);
  });
  it("walks on steps alone, and takes the watch's distance where there is one", () => {
    const s = series({ steps: () => 10000, sleep: () => 7 });
    const x = monthTale({ ...none, start, today: "2027-01-02", habits: [], done: new Map(), series: s, km: new Map([[start, 10]]) })!;
    expect(x.steps.sum).toBe(310000);
    expect(x.steps.km).toBeCloseTo(10 + 30 * 7);
    expect(reached(220)).toEqual({ past: ["baqubah", "karbala", "samarra", "najaf"], next: "kirkuk" });
    expect(reached(9)).toEqual({ past: [], next: "baqubah" });
  });
  it("reads the weight from the middle of the first and the last readings", () => {
    const x = monthTale({ ...none, start, today: "2027-01-02", habits: [], done: new Map(), series: series({ sleep: () => 7, steps: () => 5000, weight: (i) => (i % 5 ? null : 90 - i / 10) }) })!;
    expect(x.weight!.from).toBeCloseTo((90 + 89.5 + 89) / 3);
    expect(x.weight!.to).toBeCloseTo((88 + 87.5 + 87) / 3);
  });
  it("says nothing about an empty month", () => {
    expect(monthTale({ ...none, start, today: "2027-01-02", habits: [], done: new Map(), series: series({}) })).toBeNull();
  });
});

describe("the hardest habit", () => {
  const today = "2026-12-24" as Day, base = { today, away: () => false, skip: () => false };
  it("is the one missed more often than kept, with the days it goes best on", () => {
    // Sundays, Tuesdays and Thursdays kept, the rest not.
    const done = new Map([["read", kept(60, (i) => [0, 2, 4].includes(new Date(`${addDays("2026-10-25", i)}T00:00:00Z`).getUTCDay()), "2026-10-25")], ["walk", kept(60, () => true, "2026-10-25")]]);
    const x = hardest({ ...base, habits: [habit("read"), habit("walk")], done })!;
    expect([x.h.id, x.kept, x.due, x.days]).toEqual(["read", 12, 28, "024"]);
    expect(hardest({ ...base, skip: (h) => h.id === "read", habits: [habit("read"), habit("walk")], done })).toBeNull();
  });
  it("leaves alone what is new, on its way up, or on days of its own", () => {
    expect(hardest({ ...base, habits: [habit("new", { startDay: "2026-12-15" })], done: new Map() })).toBeNull();
    expect(hardest({ ...base, habits: [habit("up")], done: new Map([["up", kept(6, () => true, "2026-12-18")]]) })).toBeNull();
    expect(hardest({ ...base, habits: [habit("own", { frequency: "days", days: "13" })], done: new Map() })).toMatchObject({ days: null });
  });
});

describe("what goes together", () => {
  it("puts the strongest first and never explains a habit with a habit", () => {
    const long = (i: number) => i % 2 === 0;
    const s = series({ sleep: (i) => (long(i) ? 8 : 6), mood: (i) => (long(i) ? 5 : 3) + (i % 3) * 0.1, habits: (i) => (long(i) ? 90 : 60) + (i % 3) });
    const factors = [{ id: "sleep", on: (d: Day) => (s.sleep.get(d) ?? 0) >= 7 }, { id: "read", on: (d: Day) => (s.sleep.get(d) ?? 0) >= 7 }];
    const x = findings(s, factors, "2026-12-31");
    expect(x.filter((f) => f.of === "habits").map((f) => f.id)).toEqual(["sleep"]);
    expect(x.some((f) => f.of === "mood" && f.id === "read")).toBe(true);
    expect(x.every((f) => f.of !== "sleep" || f.id !== "sleep")).toBe(true);
  });
  it("counts the days still missing", () => {
    expect(notYet(series({ mood: (i) => (i < 4 ? 3 : null), sleep: () => 7 }), "2026-12-31")).toEqual([{ id: "mood", left: 6 }, { id: "energy", left: 10 }]);
  });
});

it("knows the usual night and how far the others are from it", () => {
  const watch = new Map([["2026-12-20", { bed: 1440, wake: "07:00" }], ["2026-12-21", { bed: 1500, wake: "08:00" }], ["2026-12-22", { bed: 1470, wake: "07:30" }], ["2026-12-23", { wake: "07:30" }]]);
  const x = bedTimes(watch, "2026-12-24", 7)!;
  expect([timeOf(x.from), timeOf(x.to), x.off]).toEqual(["0:30", "7:30", 30]);
  expect(x.nights.filter(Boolean)).toHaveLength(3);
  expect(bedTimes(new Map([...watch].slice(2)), "2026-12-24", 7)).toBeNull();
});

it("a run forgets one miss, not the day itself", () => {
  const days = [1, 1, 1, 0, 1, 1].map((on, i) => ({ day: addDays(start, i), on: !!on }));
  expect(walk(days)).toMatchObject({ current: 5, best: 5 });
  expect([...walk(days).spares]).toEqual([addDays(start, 3)]);
  expect(walk([...days, { day: addDays(start, 6), on: false }])).toMatchObject({ current: 0, best: 5 });
});
