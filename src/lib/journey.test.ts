import { describe, expect, it } from "vitest";
import { falconLine, falconMood, reactionFor } from "./mascot";
import { countIn, falconOutfit, isFinalWeek, milestoneDue, milestoneMarks, milestonesPassed, nextMilestone, phaseOf, weightPlan, weddingYearStarting } from "./journey";

describe("phases", () => {
  it("names the road", () => {
    expect([200, 31, 30, 8, 7, 1, 0, -1].map(phaseOf)).toEqual(["climb", "climb", "stretch", "stretch", "final", "final", "wedding", "after"]);
  });
  it("final week: auto in the last 7 days, or forced", () => {
    expect(isFinalWeek(7, "auto")).toBe(true);
    expect(isFinalWeek(8, "auto")).toBe(false);
    expect(isFinalWeek(20, "on")).toBe(true);
    expect(isFinalWeek(3, "off")).toBe(false);
    expect(isFinalWeek(-2, "on")).toBe(false);
  });
  it("the falcon dresses up for the last week", () => {
    expect([30, 8, 7, 0, -1, -2].map(falconOutfit)).toEqual(["none", "none", "groom", "groom", "groom", "none"]);
  });
});

describe("milestones", () => {
  it("fire on the day, or a few days late, once", () => {
    expect(milestoneDue(106, [])).toBeNull();
    expect(milestoneDue(100, [])).toBe(100);
    expect(milestoneDue(98, [])).toBe(100); // opened two days late
    expect(milestoneDue(96, [])).toBeNull(); // too late: not a surprise any more
    expect(milestoneDue(100, ["m100"])).toBeNull();
    expect(milestoneDue(7, ["m100", "m50", "m30"])).toBe(7);
    expect(milestoneDue(1, [])).toBe(1);
    expect(milestoneDue(0, [])).toBe(0);
  });
  it("the last-day marks are not late-able", () => {
    expect(milestoneDue(-1, [])).toBeNull();
  });
  it("quietly retires the ones that slipped past", () => {
    expect(milestonesPassed(48, ["m100"])).toEqual([]); // m50 still inside its grace window
    expect(milestonesPassed(45, ["m100"])).toEqual(["m50"]);
    expect(milestonesPassed(60, [])).toEqual(["m100"]);
    expect(milestonesPassed(5, ["m100"])).toEqual(["m50", "m30"]); // m7 is still celebratable
  });
  it("knows what's next and where the ticks sit", () => {
    expect(nextMilestone(106)).toEqual({ m: 100, inDays: 6 });
    expect(nextMilestone(8)).toEqual({ m: 7, inDays: 1 });
    expect(nextMilestone(1)).toEqual({ m: 0, inDays: 1 });
    expect(nextMilestone(0)).toBeNull();
    const marks = milestoneMarks("2026-12-08", "2027-03-27"); // 109 days
    expect(marks.map((x) => x.m)).toEqual([100, 50, 30, 7]);
    expect(marks[0].pct).toBeCloseTo(((109 - 100) / 109) * 100);
    expect(milestoneMarks("2027-03-01", "2027-03-27").map((x) => x.m)).toEqual([7]);
  });
});

describe("weight plan", () => {
  const base = { startKg: 105, startDay: "2026-12-08", goalKg: 90, today: "2026-12-08", wedding: "2027-03-27" };
  it("needs a goal below the start weight", () => {
    expect(weightPlan({ ...base, goalKg: null, currentKg: 105 })).toBeNull();
    expect(weightPlan({ ...base, goalKg: 110, currentKg: 105 })).toBeNull();
  });
  it("splits the road into a weekly target", () => {
    const p = weightPlan({ ...base, currentKg: 105 })!;
    expect(p.daysLeft).toBe(109);
    expect(p.remainingKg).toBe(15);
    expect(p.perWeekKg).toBeCloseTo(15 / (109 / 7), 1);
    expect(p.status).toBe("on");
    expect(p.weekTargetKg).toBeCloseTo(105 - p.perWeekKg, 1);
    expect(p.tooFast).toBe(false);
  });
  it("says ahead or behind the straight line", () => {
    const mid = { ...base, today: "2027-02-01" };
    const planned = weightPlan({ ...mid, currentKg: 100 })!.plannedKg;
    expect(planned).toBeLessThan(100);
    expect(weightPlan({ ...mid, currentKg: 100 })!.status).toBe("behind");
    expect(weightPlan({ ...mid, currentKg: planned - 1 })!.status).toBe("ahead");
    expect(weightPlan({ ...mid, currentKg: planned + 0.2 })!.status).toBe("on");
  });
  it("flags a pace nobody should chase, and a reached goal", () => {
    expect(weightPlan({ ...base, today: "2027-03-01", currentKg: 100 })!.tooFast).toBe(true);
    const done = weightPlan({ ...base, today: "2027-03-01", currentKg: 89.5 })!;
    expect(done.reached).toBe(true);
    expect(done.status).toBe("ahead");
    expect(done.weekTargetKg).toBe(90);
  });
  it("on the wedding day, what's left is what's left", () => {
    const p = weightPlan({ ...base, today: "2027-03-27", currentKg: 92 })!;
    expect(p.perWeekKg).toBe(2);
  });
});

describe("falcon", () => {
  it("feels the time and the list", () => {
    expect(falconMood({ score: 0, hour: 9, left: 100 })).toBe("idle");
    expect(falconMood({ score: 0.3, hour: 9, left: 100 })).toBe("happy");
    expect(falconMood({ score: 0.7, hour: 14, left: 100 })).toBe("proud");
    expect(falconMood({ score: 1, hour: 14, left: 100 })).toBe("cheer");
    expect(falconMood({ score: 0.1, hour: 20, left: 100 })).toBe("worried");
    expect(falconMood({ score: 1, hour: 23, left: 100 })).toBe("sleepy");
    expect(falconMood({ score: 0, hour: 3, left: 100 })).toBe("sleepy");
    expect(falconMood({ score: 0, hour: 9, left: 5 })).toBe("focus");
  });
  it("has a line for every mood in both languages, steady within a day", () => {
    for (const mood of ["idle", "happy", "cheer", "sleepy", "proud", "worried", "focus"] as const) {
      for (const lang of ["en", "ar"] as const) {
        expect(falconLine(mood, lang, 5).length).toBeGreaterThan(3);
        expect(falconLine(mood, lang, 5)).toBe(falconLine(mood, lang, 5));
      }
    }
    expect(reactionFor("all", "en", 0).mood).toBe("cheer");
    expect(reactionFor("water", "ar", 7).text.length).toBeGreaterThan(0);
  });
});

import { breathAt, PATTERNS, SMALL } from "./breathe";

describe("breathing", () => {
  it("grows on the in-breath, shrinks on the out", () => {
    const calm = PATTERNS.calm;
    expect(breathAt(calm, 0)).toMatchObject({ kind: "in", remaining: 4, scale: SMALL });
    expect(breathAt(calm, 2).scale).toBeCloseTo((SMALL + 1) / 2);
    expect(breathAt(calm, 4)).toMatchObject({ kind: "out", scale: 1 });
    expect(breathAt(calm, 7).scale).toBeCloseTo(1 - (1 - SMALL) * 0.5);
    expect(breathAt(calm, 10)).toMatchObject({ kind: "in", cycles: 1 });
  });
  it("holds keep the size they arrived at", () => {
    const box = PATTERNS.box;
    expect(breathAt(box, 5)).toMatchObject({ kind: "hold", scale: 1, remaining: 3 });
    expect(breathAt(box, 13)).toMatchObject({ kind: "hold", scale: SMALL });
    const sleep = PATTERNS.sleep;
    expect(breathAt(sleep, 6)).toMatchObject({ kind: "hold", scale: 1 });
    expect(breathAt(sleep, 12).kind).toBe("out");
  });
});

describe("countIn", () => {
  it("shows the countdown in other units", () => {
    // Fri 11 Dec 2026 to Sat 27 Mar 2027 is 106 days.
    expect(countIn("days", "2026-12-11", "2027-03-27", 3)).toBe(106);
    expect(countIn("weeks", "2026-12-11", "2027-03-27", 3)).toBe(15.1);
    expect(countIn("meals", "2026-12-11", "2027-03-27", 3)).toBe(318);
    expect(countIn("workouts", "2026-12-11", "2027-03-27", 3)).toBe(45);
    // Fridays strictly between: 18 Dec 2026 ... 26 Mar 2027 = 15.
    expect(countIn("fridays", "2026-12-11", "2027-03-27", 3)).toBe(15);
  });
  it("never goes negative after the wedding", () => {
    expect(countIn("meals", "2027-04-01", "2027-03-27", 3)).toBe(0);
    expect(countIn("fridays", "2027-04-01", "2027-03-27", 3)).toBe(0);
  });
});

describe("weddingYearStarting", () => {
  it("shows on New Year's Eve before the wedding year", () => {
    expect(weddingYearStarting("2026-12-31", "2027-03-27")).toBe(2027);
    expect(weddingYearStarting("2027-01-03", "2027-03-27")).toBe(2027);
  });
  it("stays away the rest of the time", () => {
    expect(weddingYearStarting("2026-12-30", "2027-03-27")).toBeNull();
    expect(weddingYearStarting("2027-01-04", "2027-03-27")).toBeNull();
    expect(weddingYearStarting("2025-12-31", "2027-03-27")).toBeNull();
    expect(weddingYearStarting("2027-01-01", "2027-01-01")).toBeNull();
  });
});
