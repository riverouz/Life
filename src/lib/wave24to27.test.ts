import { describe, expect, it } from "vitest";
import { sleepWindowHours } from "@/components/settings/SettingsScreen";
import { moodChartIndexAt, moodChartX } from "@/components/history/MoodHabitsCard";
import { formatYearSummaryText } from "@/components/history/Nest";

describe("Waves 24–27 helpers", () => {
  describe("sleepWindowHours", () => {
    it("computes overnight and same-day sleep windows rounded to 0.1h", () => {
      expect(sleepWindowHours("23:00", "07:00")).toBe(8);
      expect(sleepWindowHours("00:30", "07:00")).toBe(6.5);
      expect(sleepWindowHours("22:15", "06:00")).toBe(7.8);
      expect(sleepWindowHours("07:00", "07:00")).toBe(24);
    });

    it("returns null for invalid times", () => {
      expect(sleepWindowHours("", "07:00")).toBeNull();
      expect(sleepWindowHours("25:00", "07:00")).toBeNull();
      expect(sleepWindowHours("23:60", "07:00")).toBeNull();
    });
  });

  describe("moodChart coordinate helpers", () => {
    it("flows left-to-right in LTR and round-trips pointer hit testing", () => {
      const xs = [0, 1, 2, 3].map((i) => moodChartX(i, 4, 300, 30, 10, false));
      expect(xs[0]).toBeLessThan(xs[1]);
      expect(xs[1]).toBeLessThan(xs[2]);
      expect(xs[2]).toBeLessThan(xs[3]);
      for (let i = 0; i < 4; i++) {
        expect(moodChartIndexAt(xs[i], 4, 300, 30, 10, false)).toBe(i);
      }
      expect(moodChartIndexAt(-20, 4, 300, 30, 10, false)).toBe(0);
      expect(moodChartIndexAt(500, 4, 300, 30, 10, false)).toBe(3);
    });

    it("flows right-to-left in RTL and round-trips pointer hit testing", () => {
      const xs = [0, 1, 2, 3].map((i) => moodChartX(i, 4, 300, 30, 10, true));
      expect(xs[0]).toBeGreaterThan(xs[1]);
      expect(xs[1]).toBeGreaterThan(xs[2]);
      expect(xs[2]).toBeGreaterThan(xs[3]);
      for (let i = 0; i < 4; i++) {
        expect(moodChartIndexAt(xs[i], 4, 300, 30, 10, true)).toBe(i);
      }
      expect(moodChartIndexAt(500, 4, 300, 30, 10, true)).toBe(0);
      expect(moodChartIndexAt(-20, 4, 300, 30, 10, true)).toBe(3);
    });
  });

  describe("formatYearSummaryText", () => {
    it("formats English and Iraqi Arabic summaries with Western digits and optional weight loss", () => {
      const en = formatYearSummaryText({ days: 42, lostKg: 4.5, workouts: 18, waterGlasses: 320, bestStreak: 12, lang: "en" });
      expect(en).toContain("42 days logged");
      expect(en).toContain("-4.5 kg");
      expect(en).toContain("18 workouts");
      expect(en).toContain("320 glasses");
      expect(en).toContain("12 streak");

      const arNoLoss = formatYearSummaryText({ days: 10, lostKg: 0, workouts: 3, waterGlasses: 1050, bestStreak: 5, lang: "ar" });
      expect(arNoLoss).toContain("10 يوم");
      expect(arNoLoss).toContain("1,050 كوب");
      expect(arNoLoss).not.toContain("كغم");
      expect(arNoLoss).not.toMatch(/[\u0660-\u0669\u06F0-\u06F9]/);
    });
  });
});
