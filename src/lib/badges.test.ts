import { describe, expect, it } from "vitest";
import { badgeList, longestRun, type BadgeFacts } from "./badges";

const none: BadgeFacts = {
  weighIns: 0,
  lostKg: 0,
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

describe("badges", () => {
  it("finds the longest run of days, across month ends", () => {
    expect(longestRun([])).toBe(0);
    expect(longestRun(["2026-12-30", "2026-12-31", "2027-01-01", "2027-01-03"])).toBe(3);
  });
  it("earns, caps progress, and lists earned badges first", () => {
    const list = badgeList({ ...none, weighIns: 4, lostKg: 3.2, waterDays: ["2026-12-01", "2026-12-02"] });
    expect(list[0].earned).toBe(true);
    const by = Object.fromEntries(list.map((b) => [b.id, b]));
    expect(by.firstWeigh).toMatchObject({ earned: true, have: 1 });
    expect(by.lost2.earned).toBe(true);
    expect(by.lost5).toMatchObject({ earned: false, have: 3.2, target: 5 });
    expect(by.water7.have).toBe(2);
    expect(badgeList(none).every((b) => !b.earned)).toBe(true);
  });
});
