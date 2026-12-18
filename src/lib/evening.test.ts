import { describe, expect, it } from "vitest";
import { eveningSteps, isEvening, openMeals, windingDown, type EveningInput } from "./evening";

const base: EveningInput = { showMood: true, mood: null, showMeals: true, mealsGoal: 2, meals: {}, skipped: [], openSupps: 2, showNotes: true, hasJournal: false };

describe("the evening check-in", () => {
  it("asks only what isn't logged yet, in a fixed order", () => {
    expect(eveningSteps(base)).toEqual(["mood", "meals", "supps", "journal"]);
    expect(eveningSteps({ ...base, mood: 4, openSupps: 0, hasJournal: true })).toEqual(["meals"]);
    expect(eveningSteps({ ...base, showMood: false, showMeals: false, showNotes: false, openSupps: 0 })).toEqual([]);
  });
  it("stops asking about meals once the day's meals are settled", () => {
    expect(openMeals({ mealsGoal: 2, meals: { lunch: "ok" }, skipped: ["breakfast"] })).toEqual([]);
    expect(openMeals({ mealsGoal: 2, meals: { lunch: "ok" }, skipped: [] })).toEqual(["breakfast", "dinner"]);
    expect(openMeals({ mealsGoal: 0, meals: {}, skipped: [] })).toEqual(["breakfast", "lunch", "dinner"]);
  });
  it("starts in the evening", () => {
    expect(isEvening("19:29")).toBe(false);
    expect(isEvening("19:30")).toBe(true);
    expect(isEvening("23:50")).toBe(true);
  });
});

describe("wind-down mode", () => {
  it("runs from an hour before bed until wake, across midnight", () => {
    expect(windingDown("21:59", "23:00", "07:00")).toBe(false);
    expect(windingDown("22:00", "23:00", "07:00")).toBe(true);
    expect(windingDown("01:30", "23:00", "07:00")).toBe(true);
    expect(windingDown("07:00", "23:00", "07:00")).toBe(false);
    expect(windingDown("23:40", "00:30", "08:00")).toBe(true);
    expect(windingDown("23:20", "00:30", "08:00")).toBe(false);
  });
});
