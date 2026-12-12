import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import { db } from "./db";
import { setMeal } from "./actions";
import { mealSkipId, setSkipped, skippedOf } from "./meals";

beforeEach(async () => {
  await db.entries.clear();
  await db.meals.clear();
});

describe("skipping a meal", () => {
  it("marks it skipped, clears its rating, and unmarks back to nothing", async () => {
    await setMeal("2026-12-12", "breakfast", "ok");
    await setSkipped("2026-12-12", "breakfast", true);
    await setSkipped("2026-12-12", "dinner", true);
    const e = await db.entries.get(mealSkipId("2026-12-12"));
    expect(skippedOf(e?.data)).toEqual(["breakfast", "dinner"]);
    const rows = await db.meals.where("day").equals("2026-12-12").toArray();
    expect(rows.filter((m) => m.quality != null)).toHaveLength(0);
    await setSkipped("2026-12-12", "breakfast", false);
    await setSkipped("2026-12-12", "dinner", false);
    expect((await db.entries.get(mealSkipId("2026-12-12")))?.deleted).toBe(true);
  });
});
