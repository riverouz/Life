import { describe, expect, it } from "vitest";
import { DISH_NAMES, dishPicks } from "./dishNames";

describe("names for a meal", () => {
  it("puts one's own usual meals before the table's, each once", () => {
    const own = [1, 2, 3].map((d) => ({ day: `2026-12-0${d}`, slot: "dinner" as const, name: "كباب", quality: null }));
    const p = dishPicks(own, [], "dinner", "ar");
    expect(p[0].name).toBe("كباب");
    expect(p.filter((x) => x.name === "كباب")).toHaveLength(1);
    // Named in Arabic once, it isn't offered again in English.
    expect(dishPicks(own, [], "dinner", "en").some((x) => x.name === "Kebab")).toBe(false);
  });
  it("has names in both languages for every meal", () => {
    for (const list of Object.values(DISH_NAMES)) {
      expect(list.length).toBeGreaterThan(6);
      expect(new Set(list.map((x) => x[1])).size).toBe(list.length);
      for (const [en, ar] of list) { expect(en).toMatch(/^[A-Z]/); expect(ar).toMatch(/^[ء-ي ]+$/); }
    }
  });
});
