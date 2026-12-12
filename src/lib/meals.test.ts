import { describe, expect, it } from "vitest";
import { mealPicks, repeatable, toggleFav, type NamedMeal } from "./meals";

const h: NamedMeal[] = [
  { day: "2026-12-01", slot: "breakfast", name: "Eggs and bread", quality: "ok" },
  { day: "2026-12-02", slot: "breakfast", name: "eggs  and bread", quality: "healthy" },
  { day: "2026-12-03", slot: "lunch", name: "Chicken salad", quality: "healthy" },
  { day: "2026-12-04", slot: "dinner", name: "Dolma", quality: "bad" },
  { day: "2026-12-05", slot: "lunch", name: "Chicken salad", quality: "healthy" },
  { day: "2026-12-06", slot: "breakfast", name: "Oats", quality: "healthy" },
];

describe("mealPicks", () => {
  it("puts what you have at that time of day first and merges spellings", () => {
    const p = mealPicks(h, [], "breakfast");
    expect(p[0]).toMatchObject({ name: "eggs and bread", count: 2, quality: "healthy" });
    expect(p[1].name).toBe("Oats");
    expect(p.map((x) => x.name)).toContain("Chicken salad");
  });
  it("puts favourites first, even unlogged ones", () => {
    const p = mealPicks(h, ["dolma", "Lentil soup"], "breakfast");
    expect(p.slice(0, 2).map((x) => x.fav)).toEqual([true, true]);
    expect(p.map((x) => x.name)).toContain("Lentil soup");
  });
  it("keeps to the limit", () => {
    expect(mealPicks(h, [], "lunch", 2)).toHaveLength(2);
  });
});

describe("repeatable", () => {
  it("offers yesterday's meals that today hasn't logged", () => {
    expect(
      repeatable(
        { breakfast: { quality: "healthy", name: "Oats" }, lunch: { quality: "ok", name: null } },
        { breakfast: { quality: "healthy", name: null } },
      ),
    ).toEqual(["lunch"]);
  });
  it("offers nothing when yesterday is empty", () => {
    expect(repeatable({}, {})).toEqual([]);
  });
});

describe("toggleFav", () => {
  it("adds and removes regardless of case", () => {
    expect(toggleFav([], " Oats ")).toEqual(["Oats"]);
    expect(toggleFav(["Oats"], "oats")).toEqual([]);
  });
});

describe("meals you eat and skip", () => {
  it("counts the day done at the meals you eat, two at most in Ramadan", async () => {
    const { mealsGoalFor, skippedOf } = await import("./meals");
    expect(mealsGoalFor(3, false)).toBe(3);
    expect(mealsGoalFor(2, false)).toBe(2);
    expect(mealsGoalFor(0, false)).toBe(1);
    expect(mealsGoalFor(3, true)).toBe(2);
    expect(mealsGoalFor(1, true)).toBe(1);
    expect(skippedOf({ slots: ["dinner", "x", "breakfast"] })).toEqual(["breakfast", "dinner"]);
    expect(skippedOf(undefined)).toEqual([]);
  });
});
