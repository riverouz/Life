import { describe, expect, it } from "vitest";
import { addDays } from "./dates";
import type { Habit, MealLog } from "./db";
import { moodByHabit, storyWeekDay, weekStartOf, weekStats } from "./insights";

const T = "2026-12-09"; // a Wednesday
const ago = (n: number) => addDays(T, -n);
const habit = (id: string, startDay = ago(60)): Habit => ({
  id, name: id, emoji: "•", kind: "habit", sortOrder: 0, startDay, archived: false, updatedAt: "", dirty: 0,
});

describe("weekStartOf", () => {
  it("starts weeks on Saturday", () => {
    expect(weekStartOf(T)).toBe("2026-12-05");
    expect(weekStartOf("2026-12-05")).toBe("2026-12-05");
    expect(weekStartOf("2026-12-11")).toBe("2026-12-05"); // Friday
  });
});

describe("moodByHabit", () => {
  const walk = habit("walk");
  const moods = new Map([
    [ago(1), 4], [ago(2), 5], [ago(3), 4], // walked
    [ago(4), 2], [ago(5), 3], [ago(6), 2], // didn't
  ]);
  const done = new Map([["walk", new Set([ago(1), ago(2), ago(3)])]]);

  it("compares mood on done vs not-done days", () => {
    const [lift] = moodByHabit([walk], done, moods, T);
    expect(lift.withAvg).toBeCloseTo(13 / 3);
    expect(lift.withoutAvg).toBeCloseTo(7 / 3);
    expect(lift).toMatchObject({ nWith: 3, nWithout: 3 });
  });

  it("stays quiet without enough days on both sides", () => {
    const few = new Map([[ago(1), 4], [ago(2), 2]]);
    expect(moodByHabit([walk], done, few, T)).toEqual([]);
  });

  it("ignores days before the habit existed", () => {
    expect(moodByHabit([habit("walk", ago(3))], done, moods, T)).toEqual([]);
  });
});

describe("weekStats", () => {
  it("summarises a week without counting today's unfinished habits", () => {
    const h = [habit("a"), habit("b")];
    const done = new Map([
      ["a", new Set([ago(4), ago(3), ago(2), ago(1), T])], // Sat..Wed
      ["b", new Set([ago(4)])],
    ]);
    const meals: MealLog[] = [
      { key: "1", day: ago(1), slot: "lunch", quality: "healthy", updatedAt: "", dirty: 0 },
      { key: "2", day: ago(1), slot: "dinner", quality: "bad", updatedAt: "", dirty: 0 },
      { key: "3", day: ago(2), slot: "dinner", quality: null, updatedAt: "", dirty: 0 },
      { key: "4", day: ago(9), slot: "lunch", quality: "healthy", updatedAt: "", dirty: 0 },
    ];
    const s = weekStats(weekStartOf(T), addDays(weekStartOf(T), 6), T, {
      habits: h,
      done,
      water: new Map([[ago(1), { count: 8, goal: 8 }], [ago(2), { count: 5, goal: 8 }]]),
      moods: new Map([[ago(1), 4], [T, 2]]),
      sleep: new Map([[ago(1), 7], [ago(2), 6]]),
      meals,
      workoutDays: new Set([ago(4), ago(1), ago(9)]),
      weights: new Map([[ago(2), 103], [ago(1), 102], [ago(8), 104]]),
    });
    // Sat–Tue: 4 days × 2 habits = 8 possible; today: only "a" (done) counts.
    expect(s).toMatchObject({ habitsDone: 6, habitsPossible: 9, waterGoalDays: 1, waterDays: 4, moodAvg: 3, sleepAvg: 6.5 });
    expect(s).toMatchObject({ healthyMeals: 1, mealsLogged: 2, workouts: 2, weightAvg: 102.5 });
  });
});

describe("active run", () => {
  it("counts back from today, or from yesterday while today is empty", async () => {
    const { activeRun } = await import("./insights");
    const s = new Set(["2026-12-09", "2026-12-10", "2026-12-11"]);
    expect(activeRun(s, "2026-12-12")).toBe(3);
    expect(activeRun(new Set([...s, "2026-12-12"]), "2026-12-12")).toBe(4);
    expect(activeRun(s, "2026-12-14")).toBe(0);
  });
});

describe("storyWeekDay", () => {
  it("tells the week just ended on Saturday and Sunday, and this week from Monday", () => {
    expect(storyWeekDay("2026-12-12")).toBe("2026-12-11"); // Saturday
    expect(storyWeekDay("2026-12-13")).toBe("2026-12-11"); // Sunday
    expect(storyWeekDay("2026-12-14")).toBe("2026-12-14"); // Monday
    expect(storyWeekDay("2026-12-18")).toBe("2026-12-18"); // Friday
  });
});
