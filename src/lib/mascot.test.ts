import { describe, expect, it } from "vitest";
import { heroNudge, reactionFor } from "./mascot";

describe("heroNudge", () => {
  it("speaks up after a short night, in the morning", () => {
    expect(heroNudge({ sleep: 5, water: 3, hour: 8 })).toBe("nudge.shortNight");
    expect(heroNudge({ sleep: 5, water: 3, hour: 16 })).toBeNull();
    expect(heroNudge({ sleep: 7.5, water: 3, hour: 8 })).toBeNull();
  });

  it("asks for a first glass from late morning", () => {
    expect(heroNudge({ sleep: null, water: 0, hour: 12 })).toBe("nudge.noWater");
    expect(heroNudge({ sleep: null, water: 0, hour: 9 })).toBeNull();
    expect(heroNudge({ sleep: null, water: 1, hour: 12 })).toBeNull();
  });

  it("asks for a weigh-in after a few days without one, in the morning", () => {
    expect(heroNudge({ sleep: null, water: 2, hour: 7, sinceWeigh: 5 })).toBe("nudge.weigh");
    expect(heroNudge({ sleep: null, water: 2, hour: 7, sinceWeigh: 2 })).toBeNull();
    expect(heroNudge({ sleep: null, water: 2, hour: 15, sinceWeigh: 5 })).toBeNull();
  });
  it("asks for water on summer afternoons when behind", () => {
    expect(heroNudge({ sleep: null, water: 2, hour: 14, month: 7, goal: 8 })).toBe("nudge.heat");
    expect(heroNudge({ sleep: null, water: 5, hour: 14, month: 7, goal: 8 })).toBeNull();
    expect(heroNudge({ sleep: null, water: 2, hour: 14, month: 12, goal: 8 })).toBeNull();
    expect(heroNudge({ sleep: null, water: 2, hour: 20, month: 7, goal: 8 })).toBeNull();
  });
  it("stays quiet about water while fasting in Ramadan", () => {
    expect(heroNudge({ sleep: null, water: 0, hour: 13, fasting: true })).toBeNull();
    expect(heroNudge({ sleep: null, water: 2, hour: 14, month: 7, goal: 8, fasting: true })).toBeNull();
    expect(heroNudge({ sleep: 5, water: 0, hour: 8, fasting: true })).toBeNull();
    expect(heroNudge({ sleep: null, water: 0, hour: 7, sinceWeigh: 5, fasting: true })).toBe("nudge.weigh");
  });
  it("Saqr's pet lines don't mention water while fasting", () => {
    for (let n = 0; n < 30; n++) {
      expect(reactionFor("pet", "en", n, true).text).not.toMatch(/water/i);
      expect(reactionFor("pet", "ar", n, true).text).not.toMatch(/ماي/);
    }
  });
});
