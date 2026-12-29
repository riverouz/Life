import { describe, expect, it } from "vitest";
import { parseFittingCm } from "@/components/weight/Suit";
import { filterMachineSuggestions } from "@/components/workout/MachineSheet";
import { formatWeeklyStoryShare } from "@/components/us/story/Story";

describe("Waves 16–19 helpers", () => {
  describe("parseFittingCm", () => {
    it("parses Western, Arabic-Indic, Persian digits and comma decimals", () => {
      expect(parseFittingCm("98")).toBe(98);
      expect(parseFittingCm("\u0669\u0668")).toBe(98);
      expect(parseFittingCm("\u06F8\u06F2\u066B\u06F5")).toBe(82.5);
      expect(parseFittingCm("84,5")).toBe(84.5);
      expect(parseFittingCm("102.36")).toBe(102.4);
    });

    it("rejects blanks and out-of-range measurements", () => {
      expect(parseFittingCm("")).toBeUndefined();
      expect(parseFittingCm("   ")).toBeUndefined();
      expect(parseFittingCm("19.9")).toBeUndefined();
      expect(parseFittingCm("220.1")).toBeUndefined();
      expect(parseFittingCm("abc")).toBeUndefined();
    });
  });

  describe("filterMachineSuggestions", () => {
    const sample = [
      { name: "Treadmill", kind: "cardio" as const },
      { name: "Bench press", kind: "strength" as const },
      { name: "Rowing machine", kind: "cardio" as const },
      { name: "Lat pulldown", kind: "strength" as const },
    ];

    it("filters by kind", () => {
      expect(filterMachineSuggestions(sample, "", "all", "en")).toHaveLength(4);
      expect(filterMachineSuggestions(sample, "", "cardio", "en").map((m) => m.name)).toEqual([
        "Treadmill",
        "Rowing machine",
      ]);
      expect(filterMachineSuggestions(sample, "", "strength", "en").map((m) => m.name)).toEqual([
        "Bench press",
        "Lat pulldown",
      ]);
    });

    it("filters by query across English and folded Arabic display names", () => {
      expect(filterMachineSuggestions(sample, "bench", "all", "en").map((m) => m.name)).toEqual(["Bench press"]);
      expect(filterMachineSuggestions(sample, "row", "strength", "en")).toEqual([]);
      expect(filterMachineSuggestions(sample, "tread", "cardio", "ar").map((m) => m.name)).toEqual(["Treadmill"]);
    });
  });

  describe("formatWeeklyStoryShare", () => {
    it("formats English and Iraqi Arabic weekly highlights with Western digits", () => {
      expect(
        formatWeeklyStoryShare({
          range: "Dec 20 – Dec 26",
          habitsPct: 85.6,
          sleepLabel: "7h 30m",
          stepsSum: 42350,
          lang: "en",
        }),
      ).toContain("86% habits");
      expect(
        formatWeeklyStoryShare({
          range: "20 – 26",
          habitsPct: 85.6,
          sleepLabel: "7h 30m",
          stepsSum: 42350,
          lang: "en",
        }),
      ).toContain("42,350");

      const ar = formatWeeklyStoryShare({
        range: "20 – 26",
        habitsPct: 90,
        sleepLabel: "8h",
        stepsSum: 51200,
        lang: "ar",
      });
      expect(ar).toContain("90%");
      expect(ar).toContain("51,200");
      expect(ar).not.toMatch(/[\u0660-\u0669\u06F0-\u06F9]/);
    });
  });
});
