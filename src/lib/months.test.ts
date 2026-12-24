import { describe, expect, it } from "vitest";
import { addDays, weekday } from "./dates";
import { lastWeek } from "./duo/rules";
import { WEEK_START, weekStartOf } from "./insights";
import { monthsBack } from "./months";

describe("the months of the album", () => {
  it("goes back over a new year, newest first, and stops at today", () => {
    const m = monthsBack("2026-11-20", "2027-01-09");
    expect(m.map((x) => x.key)).toEqual(["2027-01", "2026-12", "2026-11"]);
    expect(m[0]).toMatchObject({ first: "2027-01-01", last: "2027-01-09" });
    expect(m[1].last).toBe("2026-12-31");
    expect(m[2].last).toBe("2026-11-30");
  });
  it("starts each month under its own weekday", () => {
    for (const m of monthsBack("2026-01-01", "2027-03-31")) {
      expect(m.lead).toBe((weekday(m.first) - WEEK_START + 7) % 7);
      expect(addDays(weekStartOf(m.first), m.lead)).toBe(m.first);
    }
  });
});

describe("the last seven days as a duel", () => {
  const rows = (user: string, days: number[], v: number) => days.map((n) => ({ user_id: user, day: addDays("2026-12-25", -n), data: { steps: v } }));
  it("adds up both sides and leaves today and older days out", () => {
    const days = [...rows("me", [0, 1, 2, 3, 7, 8], 1000), ...rows("her", [1, 2, 3], 2000)];
    expect(lastWeek("steps", days, "me", "2026-12-25")).toEqual({ mine: 4000, theirs: 6000 });
  });
  it("says nothing when one side has hardly any days", () => {
    expect(lastWeek("steps", [...rows("me", [1, 2, 3, 4], 1000), ...rows("her", [1, 2], 2000)], "me", "2026-12-25")).toBeNull();
    expect(lastWeek("water", rows("me", [1, 2, 3], 1000), "me", "2026-12-25")).toBeNull();
  });
});
