import { describe, expect, it } from "vitest";
import { paceChartX, paceProgressAt } from "@/components/history/PaceCard";
import { statRows, weekScore } from "@/components/history/StatsCard";
import { sameAnswerCount } from "@/components/us/Book";
import { parseSlideInput } from "@/components/us/log/Stepper";
import { stepVoiceSeek } from "@/components/us/Voice";
import type { AlbumDay } from "@/lib/duo/album";
import type { WeekStats } from "@/lib/insights";

function makeAlbumDay(day: string, bodies: (string | null)[]): AlbumDay {
  return {
    day,
    meals: [],
    answer: {
      id: `ans-${day}`,
      day,
      parts: bodies.map((body, i) => ({
        reveal_id: `rev-${day}`,
        user_id: `u${i}`,
        photo: null,
        body,
        at: `${day}T12:00:00Z`,
      })),
    },
    drawings: [],
    photos: [],
    lines: [],
    hearts: 0,
    stamps: [],
  };
}

const sampleWeek: WeekStats = {
  from: "2026-12-26",
  to: "2027-01-01",
  habitsDone: 10,
  habitsPossible: 10,
  waterGoalDays: 7,
  waterDays: 7,
  moodAvg: 4,
  sleepAvg: 7,
  healthyMeals: 10,
  mealsLogged: 12,
  workouts: 3,
  weightAvg: 78,
};

describe("Waves 32-35 helpers", () => {
  it("computes LTR and RTL voice keyboard seeking with clamping", () => {
    expect(stepVoiceSeek(10, 30, "ArrowRight", false)).toBe(13);
    expect(stepVoiceSeek(10, 30, "ArrowLeft", false)).toBe(7);
    expect(stepVoiceSeek(10, 30, "ArrowRight", true)).toBe(7);
    expect(stepVoiceSeek(10, 30, "ArrowLeft", true)).toBe(13);
    expect(stepVoiceSeek(2, 30, "ArrowLeft", false)).toBe(0);
    expect(stepVoiceSeek(28, 30, "ArrowRight", false)).toBeCloseTo(29.4, 5);
    expect(stepVoiceSeek(15, 30, "Home", true)).toBe(0);
    expect(stepVoiceSeek(15, 30, "End", true)).toBeCloseTo(29.4, 5);
    expect(stepVoiceSeek(15, 30, "Enter", false)).toBeNull();
  });

  it("maps PaceChart coordinates symmetrically across LTR and RTL", () => {
    for (const rtl of [false, true]) {
      for (const f of [0, 0.25, 0.5, 0.75, 1]) {
        const x = paceChartX(f, 300, rtl);
        expect(paceProgressAt(x, 300, rtl)).toBeCloseTo(f, 5);
      }
    }
    expect(paceChartX(0, 300, false)).toBe(6);
    expect(paceChartX(1, 300, false)).toBe(288);
    expect(paceChartX(0, 300, true)).toBe(288);
    expect(paceChartX(1, 300, true)).toBe(6);
    expect(paceProgressAt(-50, 300, false)).toBe(0);
    expect(paceProgressAt(500, 300, false)).toBe(1);
    expect(paceProgressAt(500, 300, true)).toBe(0);
    expect(paceProgressAt(-50, 300, true)).toBe(1);
  });

  it("parses multilingual slide inputs with clamping and rejects blanks", () => {
    expect(parseSlideInput("75.5", 40, 150)).toBe(75.5);
    expect(parseSlideInput("\u0667\u0665\u066B\u0665", 40, 150)).toBe(75.5);
    expect(parseSlideInput("\u06F8\u06F2,\u06F2", 40, 150)).toBe(82.2);
    expect(parseSlideInput("200", 40, 150)).toBe(150);
    expect(parseSlideInput("10", 40, 150)).toBe(40);
    expect(parseSlideInput("", 40, 150)).toBeNull();
    expect(parseSlideInput("   ", 40, 150)).toBeNull();
    expect(parseSlideInput("abc", 40, 150)).toBeNull();
  });

  it("counts matching couple answers with Arabic folding and ignores blanks", () => {
    const days: AlbumDay[] = [
      makeAlbumDay("2026-12-20", ["Coffee", "  coffee "]),
      makeAlbumDay("2026-12-21", ["\u0642\u0647\u0648\u0629", "\u0642\u0647\u0648\u0647"]),
      makeAlbumDay("2026-12-22", ["\u0623\u062D\u0645\u062F", "\u0627\u062D\u0645\u062F"]),
      makeAlbumDay("2026-12-23", ["", ""]),
      makeAlbumDay("2026-12-24", ["Only one"]),
      makeAlbumDay("2026-12-25", ["Tea", "Juice"]),
    ];
    expect(sameAnswerCount(days)).toBe(3);
  });

  it("scores sleep row against custom sleep goal with default 8h", () => {
    const tt = (k: string) => k;
    const rows7 = statRows(sampleWeek, 3, tt, 7);
    const rows8 = statRows(sampleWeek, 3, tt);
    expect(rows7.find((r) => r.key === "sleep")?.frac).toBe(1);
    expect(rows8.find((r) => r.key === "sleep")?.frac).toBeCloseTo(7 / 8, 5);
    expect(weekScore(sampleWeek, 3, tt, 7)).toBe(100);
    expect(weekScore(sampleWeek, 3, tt)).toBe(97);
  });
});
