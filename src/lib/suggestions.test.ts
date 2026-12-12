import { describe, expect, it } from "vitest";
import { HABIT_SUGGESTIONS, SUPP_SUGGESTIONS } from "./actions";
import { displayName } from "./i18n";

describe("one-tap starters", () => {
  it("never offer the same thing as a habit and a supplement", () => {
    const habits = new Set(HABIT_SUGGESTIONS.map((s) => s.name.toLowerCase()));
    for (const s of SUPP_SUGGESTIONS) expect(habits.has(s.name.toLowerCase())).toBe(false);
  });
  it("give every supplement a real time", () => {
    for (const s of SUPP_SUGGESTIONS) expect(s.remindAt).toMatch(/^([01]\d|2[0-3]):[0-5]\d$/);
  });
  it("have Arabic names", () => {
    for (const s of [...HABIT_SUGGESTIONS, ...SUPP_SUGGESTIONS]) expect(displayName(s.name, "ar")).not.toBe(s.name);
  });
});
