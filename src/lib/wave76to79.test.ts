import { describe, expect, it } from "vitest";
import { badgeList, longestRun, type BadgeFacts } from "./badges";
import { dayRange, localDay, todayIn } from "./dates";
import { flightPath, flightPoint, flightProgress } from "./flight";
import { moodLabel, weekStats } from "./insights";
import { monthsBack } from "./months";
import { nightsOf } from "./nights";
import { journeyX, pace } from "./pace";
import { lastsUntil, servingsLeft } from "./supply";
import { hoursOf, type Plate } from "./table";
import { unitsFor, waterBehind } from "./waterGoal";
import { weekGrid, weekPercent } from "./weekGrid";
import { parseSlideInput } from "@/components/us/log/Stepper";

describe("Waves 76–79: core health analytics & UI edge-case guards", () => {
  it("guards dates.ts against invalid timezones, malformed ISOs, and runaway ranges", () => {
    expect(todayIn("Not/A_Zone", new Date("2026-12-20T12:00:00Z"))).toBe("2026-12-20");
    expect(localDay("not-a-date")).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(dayRange("bad", "2026-12-20")).toEqual([]);
    expect(dayRange("2026-12-25", "2026-12-20")).toEqual([]);
    expect(dayRange("2026-12-20", "2026-12-22")).toEqual(["2026-12-20", "2026-12-21", "2026-12-22"]);
  });

  it("handles malformed wake clocks and non-positive sleep hours in nightsOf", () => {
    const days = ["2026-12-18", "2026-12-19", "2026-12-20", "2026-12-21"];
    const sleep = new Map<string, number>([
      ["2026-12-18", 7.5],
      ["2026-12-19", Number.NaN],
      ["2026-12-20", -2],
      ["2026-12-21", 8],
    ]);
    const wake = new Map<string, string>([
      ["2026-12-18", "07:00"],
      ["2026-12-19", "bad"],
      ["2026-12-20", "99:99"],
      ["2026-12-21", "07:30"],
    ]);
    const res = nightsOf(days, sleep, wake);
    expect(res.bars[1]).toBeNull();
    expect(res.bars[2]).toBeNull();
    expect(res.bars[0]).not.toBeNull();
    expect(Number.isFinite(res.bars[0]!.from)).toBe(true);
    expect(Number.isFinite(res.bars[3]!.to)).toBe(true);
  });

  it("prevents moodLabel(NaN) crash and filters non-finite entries in weekStats & pace", () => {
    expect(moodLabel(Number.NaN, "en")).toBe("Okay");
    expect(moodLabel(Number.POSITIVE_INFINITY, "ar")).toBeTruthy();

    const stats = weekStats("2026-12-19", "2026-12-25", "2026-12-25", {
      habits: [],
      done: new Map(),
      water: new Map([["2026-12-20", { count: 4, goal: 0 }]]),
      moods: new Map([
        ["2026-12-20", Number.NaN],
        ["2026-12-21", 4],
      ]),
      sleep: new Map([
        ["2026-12-20", Number.NaN],
        ["2026-12-21", 7.5],
      ]),
      meals: [],
      weights: new Map([["2026-12-20", -5]]),
    });
    expect(stats.waterGoalDays).toBe(0);
    expect(stats.moodAvg).toBe(4);
    expect(stats.sleepAvg).toBe(7.5);
    expect(stats.weightAvg).toBeNull();

    const p = pace({
      points: [],
      startKg: 80,
      goalKg: 72,
      journeyStart: "2026-01-01",
      wedding: "2026-12-31",
      today: "2026-06-01",
      sleep: new Map([["2026-05-31", Number.NaN]]),
      habitsOn: () => Number.NaN,
    });
    expect(p.verdict).toBe("early");
    expect(Number.isFinite(journeyX("bad", "2026-01-01", "2026-12-31"))).toBe(true);
  });

  it("guards waterGoal, weekGrid, supply, monthsBack, badges, flight, table, and Stepper input", () => {
    expect(unitsFor(Number.NaN, 250)).toBe(8);
    expect(unitsFor(3, -100)).toBe(8);
    expect(waterBehind(Number.NaN, 8, 14)).toBe(0);
    expect(waterBehind(2, 8, Number.NaN)).toBe(0);

    const grid = weekGrid("2026-12-25", {
      habits: () => 0.5,
      water: new Map([["2026-12-25", { count: 4, goal: -1 }]]),
      sleep: new Map([["2026-12-25", 7]]),
      gym: new Set(),
      night: 0,
    });
    expect(grid.rows.water[6]).toBe(0.5);
    expect(grid.rows.sleep[6]).toBe(1);
    expect(weekPercent([0.5, Number.NaN, 1])).toBe(75);

    expect(servingsLeft({ count: Number.NaN, since: "2026-12-01" }, new Set(["2026-12-02"]))).toBe(0);
    expect(lastsUntil(0, { frequency: "daily", everyN: 1, days: "0123456", startDay: "2026-12-01", remindAt: null }, new Set(), "2026-12-10")).toBeNull();
    expect(lastsUntil(Number.NaN, { frequency: "daily", everyN: 1, days: "0123456", startDay: "2026-12-01", remindAt: null }, new Set(), "2026-12-10")).toBeNull();

    expect(monthsBack("bad", "2026-12-25")).toEqual([]);
    expect(monthsBack("2027-01-01", "2026-12-25")).toEqual([]);

    expect(longestRun(["bad", "2026-12-20", "2026-12-21"])).toBe(2);
    const facts: BadgeFacts = {
      weighIns: Number.NaN,
      lostKg: Number.NaN,
      workouts: 0,
      waterDays: [],
      goodSleepDays: [],
      breaths: 0,
      cravingsBeaten: 0,
      letters: 0,
      photos: 0,
      measures: 0,
      journal: 0,
      gratitude: 0,
      groomDays: 0,
      bestStreak: 0,
      challengesWon: 0,
      speechRuns: 0,
      worriesLetGo: 0,
    };
    const badges = badgeList(facts);
    expect(badges.every((b) => Number.isFinite(b.have) && b.have === 0)).toBe(true);

    expect(Number.isFinite(flightPoint(Number.NaN).x)).toBe(true);
    expect(flightPath(0, 1, 0)).toContain("M");
    expect(flightPath(Number.NaN, 1, 10)).toBe("");
    expect(flightProgress(Number.NaN, 100)).toBe(0);

    const fakePhoto = { id: "1", kind: "meal" as const, day: "2026-12-20", tag: "lunch", at: "bad", blob: new Blob(), updatedAt: 1, deleted: false, dirty: 0 as const };
    const plates: Plate[] = [
      { day: "2026-12-20", slot: "lunch", photo: fakePhoto, name: null, skipped: false },
      { day: "2026-12-21", slot: "lunch", photo: fakePhoto, name: null, skipped: false },
      { day: "2026-12-22", slot: "lunch", photo: fakePhoto, name: null, skipped: false },
    ];
    expect(hoursOf(plates, () => ({ day: "2026-12-20", minute: Number.NaN }), (d) => d)).toEqual([]);

    expect(parseSlideInput("75", 100, 50)).toBe(75);
    expect(parseSlideInput("75", Number.NaN, 100)).toBeNull();
  });
});
