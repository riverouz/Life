import { describe, expect, it } from "vitest";
import { saturdaySentence } from "./saturday";

describe("saturdaySentence", () => {
  it("stays quiet when the week has nothing in it", () => {
    expect(
      saturdaySentence({ habitPct: null, gymDone: 0, gymGoal: 3, waterHit: 0, weightDelta: null, waistDelta: null }),
    ).toBe("Last week was quiet. This week starts now.");
  });

  it("puts the week in one sentence", () => {
    const line = saturdaySentence({
      habitPct: 80,
      gymDone: 2,
      gymGoal: 3,
      waterHit: 5,
      weightDelta: -0.4,
      waistDelta: -1,
    });
    expect(line).toBe("Last week: habits 80%, gym 2 of 3, water 5 days, scale −0.4 kg, waist −1.0 cm.");
  });

  it("reads the same week in Arabic", () => {
    const line = saturdaySentence(
      { habitPct: 80, gymDone: 2, gymGoal: 3, waterHit: 5, weightDelta: null, waistDelta: null },
      "ar",
    );
    expect(line).toContain("الأسبوع الماضي");
    expect(line).toContain("2 من 3");
  });
});
