import { describe, expect, it } from "vitest";
import { countdownMark, dayDoneSay, firstTickSay, heroNudge, reactionFor, saqrHello } from "./mascot";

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

describe("saqrHello", () => {
  const base = { run: 0, activeToday: false, activeYesterday: false, everActive: false, left: 103, hour: 10, nudge: null } as const;
  it("welcomes you back after days away", () => {
    expect(saqrHello({ ...base, everActive: true })?.key).toBe("hello.back");
  });
  it("names a run worth naming once today counts", () => {
    expect(saqrHello({ ...base, run: 7, activeToday: true, activeYesterday: true, everActive: true })).toMatchObject({ key: "hello.streak", n: 7 });
    expect(saqrHello({ ...base, run: 8, activeToday: true, activeYesterday: true, everActive: true })).toBeNull();
  });
  it("marks round countdown days", () => {
    expect(saqrHello({ ...base, left: 75 })).toMatchObject({ key: "hello.countdown", n: 75 });
    expect(countdownMark(100)).toBe(false); // the milestone cheer covers it
    expect(countdownMark(14)).toBe(true);
    expect(countdownMark(1)).toBe(false);
    expect(countdownMark(103)).toBe(false);
  });
  it("asks to keep a run going in the evening", () => {
    expect(saqrHello({ ...base, run: 4, activeYesterday: true, everActive: true, hour: 18 })).toMatchObject({ key: "hello.keepRun", n: 4 });
  });
  it("falls back to the day's nudge, and sleeps at night", () => {
    expect(saqrHello({ ...base, nudge: "nudge.noWater" })?.key).toBe("nudge.noWater");
    expect(saqrHello({ ...base, everActive: true, hour: 23 })).toBeNull();
  });
});

describe("Saqr's own lines", () => {
  it("names the run when the first tick of the day lands", () => {
    expect(firstTickSay(0)).toBeNull();
    expect(firstTickSay(1)).toMatchObject({ key: "say.run", n: 2, mood: "proud" });
    expect(firstTickSay(6)).toMatchObject({ key: "say.run", n: 7, mood: "cheer" });
  });
  it("closes the day by the hour and the run", () => {
    expect(dayDoneSay(1, 15).key).toBe("say.dayDone");
    expect(dayDoneSay(4, 15)).toMatchObject({ key: "say.dayDoneRun", n: 4 });
    expect(dayDoneSay(9, 23).key).toBe("say.dayDoneNight");
  });
  it("says a kind word when only yesterday slipped", () => {
    const base = { run: 0, activeToday: false, activeYesterday: false, everActive: true, left: 120, hour: 9, nudge: null };
    expect(saqrHello({ ...base, activeDayBefore: true })?.key).toBe("hello.fresh");
    expect(saqrHello(base)?.key).toBe("hello.back");
  });
});

describe("heroNudge from the watch", () => {
  it("speaks up when resting heart rate is well over usual, in the morning", () => {
    expect(heroNudge({ sleep: 7, water: 2, hour: 9, resting: 70, restingUsual: 62 })).toBe("nudge.restingUp");
    // On a big day it points to the calm check, also in the evening.
    expect(heroNudge({ sleep: 7, water: 2, hour: 9, resting: 70, restingUsual: 62, bigDay: true })).toBe("nudge.bigCalm");
    expect(heroNudge({ sleep: 7, water: 2, hour: 19, resting: 70, restingUsual: 62, bigDay: true })).toBe("nudge.bigCalm");
    expect(heroNudge({ sleep: 7, water: 2, hour: 19, resting: 63, restingUsual: 62, bigDay: true })).not.toBe("nudge.bigCalm");
    expect(heroNudge({ sleep: 7, water: 2, hour: 9, resting: 65, restingUsual: 62 })).toBeNull();
    expect(heroNudge({ sleep: 7, water: 2, hour: 16, resting: 70, restingUsual: 62 })).toBeNull();
  });
  it("suggests a walk on a quiet afternoon, not in the morning or while fasting", () => {
    expect(heroNudge({ sleep: 7, water: 3, hour: 16, steps: 1200 })).toBe("nudge.lowSteps");
    expect(heroNudge({ sleep: 7, water: 3, hour: 10, steps: 1200 })).toBeNull();
    expect(heroNudge({ sleep: 7, water: 3, hour: 16, steps: 5000 })).toBeNull();
    expect(heroNudge({ sleep: 7, water: 3, hour: 16, steps: 1200, fasting: true })).toBeNull();
  });
  it("still says one thing at a time, short night first", () => {
    expect(heroNudge({ sleep: 5, water: 0, hour: 9, resting: 75, restingUsual: 60 })).toBe("nudge.shortNight");
  });
});
