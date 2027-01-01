import { describe, expect, it } from "vitest";
import { tokenFromLink } from "./authLink";
import { autoFor, autoMet, type AutoFacts } from "./auto";
import { bedTimes, timeOf } from "./bedTimes";
import { kgMilestone } from "./celebrate";
import { challengeFor, challengesWon } from "./challenge";
import { chapter, countAt, easeOut, shouldRunTitles, titlesFrom } from "./cinema";
import type { Day } from "./dates";
import { dishArt, dishKey, dishShown } from "./dishNames";
import type { Imported } from "./health";
import { parseLocalDates } from "@/components/us/onward/OurDates";

describe("Waves 80–83 hardening & regressions", () => {
  it("dishNames maps all SNACK_DISHES to bilingual art and keys", () => {
    expect(dishArt("Fruit")).toBe("🍎");
    expect(dishArt("Dates")).toBe("🌴");
    expect(dishArt("Nuts")).toBe("🥜");
    expect(dishArt("Yogurt")).toBe("🥛");
    expect(dishArt("Cheese")).toBe("🧀");
    expect(dishArt("Tea & biscuit")).toBe("🫖");
    expect(dishArt("Hummus")).toBe("🫘");
    expect(dishArt("Dark chocolate")).toBe("🍫");

    expect(dishKey("مكسرات")).toBe("nuts");
    expect(dishShown("Nuts", "ar")).toBe("مكسرات");
    expect(dishArt("شوكولاتة داكنة")).toBe("🍫");
    expect(dishArt("roasted nuts")).toBe("🥜");
    expect(dishArt("cheese toast")).toBe("🧀");
  });

  it("bedTimes guards invalid clocks, non-finite beds, small n, and NaN timeOf", () => {
    const watch = new Map<Day, Imported>([
      ["2026-12-01", { wake: "25:99", bed: 1400 }],
      ["2026-12-02", { wake: "bad", bed: 1400 }],
      ["2026-12-03", { wake: "07:00", bed: Number.NaN }],
      ["2026-12-04", { wake: "07:10", bed: 1410 }],
      ["2026-12-05", { wake: "07:20", bed: 1420 }],
    ]);
    expect(bedTimes(watch, "2026-12-10", 14)).toBeNull();
    expect(bedTimes(watch, "2026-12-10", 2)).toBeNull();
    expect(bedTimes(watch, "2026-12-10", Number.NaN)).toBeNull();
    expect(timeOf(Number.NaN)).toBe("0:00");
    expect(timeOf(Number.POSITIVE_INFINITY)).toBe("0:00");
    expect(timeOf(23 * 60 + 15)).toBe("23:15");
  });

  it("autoMet requires positive finite goals and autoFor clamps steps", () => {
    const zeroFacts: AutoFacts = {
      water: 0,
      waterGoal: 0,
      workout: false,
      stand: 0,
      standGoal: Number.NaN,
    };

    expect(autoMet({ by: "water" }, zeroFacts)).toBe(false);
    expect(autoMet({ by: "stand" }, zeroFacts)).toBe(false);
    expect(autoMet({ by: "water" }, { ...zeroFacts, water: 8, waterGoal: 8 })).toBe(true);

    expect(autoFor("99999 steps")).toEqual({ by: "steps", n: 30000 });
    expect(autoFor("8,000 steps")).toEqual({ by: "steps", n: 8000 });
  });

  it("kgMilestone ignores non-finite or non-positive weight inputs", () => {
    expect(kgMilestone(Number.NaN, 86, 85, 75)).toBeNull();
    expect(kgMilestone(90, 86, Number.NaN, 75)).toBeNull();
    expect(kgMilestone(0, 86, 85, 75)).toBeNull();
    expect(kgMilestone(90, 86, -5, 75)).toBeNull();
    expect(kgMilestone(90, 86, 85, 75)).toEqual({ kind: "five", down: 5 });
  });

  it("challengeFor and challengesWon guard malformed days and NaN swaps", () => {
    const valid = challengeFor("bad-day", Number.NaN);
    expect(valid.challenge.id).toBeTruthy();
    expect(challengesWon([{ day: "not-a-day", data: { swaps: Number.NaN, days: [] } }])).toBe(0);
  });

  it("cinema guards non-finite values and decimal bounds", () => {
    expect(easeOut(Number.NaN)).toBe(0);
    expect(countAt(Number.NaN, 0, 0.5)).toBe("0");
    expect(countAt(100, -3, 0.5, 0)).toBe("88");
    expect(shouldRunTitles({ left: Number.NaN, quiet: false, reduce: false, seenToday: false, blocked: false })).toBe(false);
    expect(chapter(Number.NaN)).toBe("00");
    expect(titlesFrom(Number.NaN)).toBe(6);
  });

  it("tokenFromLink strips trailing punctuation around magic links", () => {
    expect(
      tokenFromLink("Tap here: https://life-habits.vercel.app/auth?token_hash=abc123&type=magiclink)."),
    ).toEqual({ hash: "abc123", type: "magiclink" });
  });

  it("parseLocalDates validates JSON shape and drops malformed entries", () => {
    expect(parseLocalDates(null)).toEqual([]);
    expect(parseLocalDates("{bad")).toEqual([]);
    expect(parseLocalDates('{"not":"array"}')).toEqual([]);
    expect(
      parseLocalDates(
        JSON.stringify([
          null,
          { id: "", title: "Empty id", day: "2027-02-01" },
          { id: "1", title: "Bad date", day: "02/01/2027" },
          { id: "2", title: "Trip", day: "2027-05-10", icon: "✈️" },
          { id: "3", title: "Anniversary", day: "2027-02-14" },
        ]),
      ),
    ).toEqual([
      { id: "3", title: "Anniversary", day: "2027-02-14", icon: "❤️" },
      { id: "2", title: "Trip", day: "2027-05-10", icon: "✈️" },
    ]);
  });
});
