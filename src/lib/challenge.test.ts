import { describe, expect, it } from "vitest";
import { CHALLENGES, challengeFor, challengesWon, ticked, toggleDay } from "./challenge";

describe("weekly challenge", () => {
  it("keeps the same challenge all week and moves on next week", () => {
    const a = challengeFor("2026-12-12");
    const b = challengeFor("2026-12-18");
    const c = challengeFor("2026-12-19");
    expect(a.weekStart).toBe(b.weekStart);
    expect(a.challenge.id).toBe(b.challenge.id);
    expect(c.challenge.id).not.toBe(a.challenge.id);
    expect(a.days).toHaveLength(7);
  });
  it("a swap picks a different one", () => {
    expect(challengeFor("2026-12-12", 1).challenge.id).not.toBe(challengeFor("2026-12-12").challenge.id);
  });
  it("every challenge is reachable in a week", () => {
    for (const c of CHALLENGES) expect(c.goal).toBeLessThanOrEqual(7);
    expect(new Set(CHALLENGES.map((c) => c.id)).size).toBe(CHALLENGES.length);
  });
  it("keeps ticks inside the week", () => {
    const { days } = challengeFor("2026-12-12");
    expect(ticked([days[0], days[0], "2020-01-01", 4], days)).toEqual([days[0]]);
    expect(toggleDay([days[0]], days[0])).toEqual([]);
    expect(toggleDay([days[2]], days[0])).toEqual([days[0], days[2]]);
  });
});

describe("retired challenges", () => {
  it("never picks the breakfast challenge, this week or any week", () => {
    expect(challengeFor("2026-12-18").challenge.id).not.toBe("protein");
    for (let w = 0; w < 120; w++)
      for (let s = 0; s < 4; s++) {
        const day = new Date(Date.UTC(2026, 0, 3 + w * 7)).toISOString().slice(0, 10);
        const c = challengeFor(day, s).challenge;
        expect(c.retired).toBeFalsy();
        expect(c.en.title.toLowerCase()).not.toContain("breakfast");
      }
  });
});

describe("challengesWon", () => {
  it("counts the weeks that reached the goal", () => {
    const week = challengeFor("2026-12-12");
    const goal = week.challenge.goal;
    const won = { day: week.weekStart, data: { days: week.days.slice(0, goal), swaps: 0 } };
    const short = { day: challengeFor("2026-12-19").weekStart, data: { days: [challengeFor("2026-12-19").weekStart], swaps: 0 } };
    expect(challengesWon([won, short, { day: null, data: {} }])).toBe(1);
  });
});
