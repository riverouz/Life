import { describe, expect, it } from "vitest";
import { bedtimeFor, heavyStretch, caffeineMg, fastingState, groomDue, pastCutoff, sleepMoodLink, sleepScore, pastBedtime, sleepWeek, waterWindowOpen, windDown } from "./care";

describe("sleep", () => {
  it("scores the night", () => {
    expect(sleepScore(0)).toBe(0);
    expect(sleepScore(8)).toBe(100);
    expect(sleepScore(7)).toBe(100);
    expect(sleepScore(6)).toBe(78);
    expect(sleepScore(4)).toBe(34);
    expect(sleepScore(2)).toBe(0);
    expect(sleepScore(11)).toBe(70);
    expect(sleepScore(15)).toBe(40);
  });
  it("a week has an average, a debt, and punishes ragged nights", () => {
    expect(sleepWeek([])).toBeNull();
    const steady = sleepWeek([8, 8, 8, 8])!;
    expect(steady).toMatchObject({ avg: 8, score: 100, debt: 0, nights: 4 });
    const ragged = sleepWeek([10, 5, 10, 5])!;
    expect(ragged.avg).toBe(7.5);
    expect(ragged.score).toBeLessThan(steady.score);
    expect(ragged.debt).toBe(5);
  });
  it("moves bedtime earlier as the day gets close", () => {
    const p = { bedtime: "23:00" };
    expect([30, 14, 10, 7, 3, 1, 0, -5].map((l) => bedtimeFor(p, l))).toEqual(["23:00", "22:45", "22:45", "22:30", "22:30", "22:00", "22:00", "23:00"]);
    expect(bedtimeFor({ bedtime: "00:15" }, 1)).toBe("23:15");
  });
  it("counts down to phone-away and bed, across midnight too", () => {
    const w = windDown({ bedtime: "23:00", screenOffMin: 45 }, 60, 21 * 60);
    expect(w).toMatchObject({ bedtime: "23:00", phoneAway: "22:15", untilPhone: 75, untilBed: 120 });
    expect(windDown({ bedtime: "23:00", screenOffMin: 45 }, 60, 23 * 60 + 30).untilBed).toBe(-30);
    expect(windDown({ bedtime: "00:30", screenOffMin: 30 }, 60, 23 * 60).untilBed).toBe(90);
  });
});

describe("caffeine and fasting", () => {
  it("adds up cups and knows the cutoff", () => {
    expect(caffeineMg(["tea", "coffee", "other"])).toBe(135);
    expect(pastCutoff("14:00", 13 * 60 + 59)).toBe(false);
    expect(pastCutoff("14:00", 14 * 60)).toBe(true);
  });
  it("flips between eating and fasting", () => {
    expect(fastingState("16:8", "12:00", 13 * 60)).toEqual({ eating: true, minutes: 7 * 60 });
    expect(fastingState("16:8", "12:00", 20 * 60)).toEqual({ eating: false, minutes: 960 });
    expect(fastingState("16:8", "12:00", 3 * 60)).toEqual({ eating: false, minutes: 9 * 60 });
    expect(fastingState("12:12", "08:00", 7 * 60 + 59).eating).toBe(false);
  });
});

describe("grooming", () => {
  it("lists what's due, skipping ticked and switched-off steps", () => {
    const ids = (l: number, done: string[] = [], off: string[] = []) => groomDue(l, new Set(done), off).map((s) => s.id);
    expect(ids(30)).toEqual([]);
    expect(ids(14)).toEqual(["teeth"]);
    expect(ids(3)).toEqual(["haircut", "skin", "teeth", "suit"]);
    expect(ids(3, ["haircut"], ["suit"])).not.toContain("haircut");
    expect(ids(3, ["haircut"], ["suit"])).not.toContain("suit");
    expect(ids(0)).toContain("scent");
  });
});

describe("sleepMoodLink", () => {
  it("waits for enough nights of each kind", () => {
    expect(sleepMoodLink(new Map([["a", 8]]), new Map([["a", 5]]))).toBeNull();
  });
  it("compares mood after full and short nights", () => {
    const sleep = new Map([["1", 8], ["2", 7.5], ["3", 7], ["4", 5], ["5", 6], ["6", 4.5], ["7", 9]]);
    const moods = new Map([["1", 4], ["2", 5], ["3", 4], ["4", 2], ["5", 3], ["6", 2]]);
    expect(sleepMoodLink(sleep, moods)).toEqual({ full: 4.3, short: 2.3, diff: 2 });
  });
});

describe("water reminder window", () => {
  it("is daytime normally and the night in Ramadan", () => {
    const ram = { ramadan: true, iftar: "18:00", suhoor: "03:30" };
    expect(waterWindowOpen({ ...ram, ramadan: false }, 12 * 60)).toBe(true);
    expect(waterWindowOpen({ ...ram, ramadan: false }, 23 * 60)).toBe(false);
    expect(waterWindowOpen(ram, 12 * 60)).toBe(false);
    expect(waterWindowOpen(ram, 18 * 60 + 10)).toBe(false);
    expect(waterWindowOpen(ram, 21 * 60)).toBe(true);
    expect(waterWindowOpen(ram, 2 * 60)).toBe(true);
    expect(waterWindowOpen(ram, 3 * 60 + 20)).toBe(false);
  });
});

describe("past bedtime", () => {
  it("nudges after bedtime until about 4 AM", () => {
    expect(pastBedtime("23:00", 23 * 60 + 10)).toBe(false);
    expect(pastBedtime("23:00", 23 * 60 + 30)).toBe(true);
    expect(pastBedtime("23:00", 60)).toBe(true);
    expect(pastBedtime("23:00", 5 * 60)).toBe(false);
    expect(pastBedtime("23:00", 15 * 60)).toBe(false);
    expect(pastBedtime("00:30", 60)).toBe(true);
    expect(pastBedtime("00:30", 23 * 60)).toBe(false);
  });
});

describe("heavy stretch", () => {
  const add = (d: string, n: number) => {
    const x = new Date(d + "T12:00:00Z");
    x.setUTCDate(x.getUTCDate() + n);
    return x.toISOString().slice(0, 10);
  };
  it("needs three low days in a row", () => {
    const m = new Map([["2026-12-09", 2], ["2026-12-10", 1], ["2026-12-11", 2]]);
    expect(heavyStretch(m, "2026-12-11", add)).toBe(true);
    m.set("2026-12-10", 3);
    expect(heavyStretch(m, "2026-12-11", add)).toBe(false);
  });
  it("reads from yesterday when today isn't logged yet", () => {
    const m = new Map([["2026-12-08", 1], ["2026-12-09", 2], ["2026-12-10", 1]]);
    expect(heavyStretch(m, "2026-12-11", add)).toBe(true);
    expect(heavyStretch(new Map([["2026-12-10", 1]]), "2026-12-11", add)).toBe(false);
  });
});
