import { describe, expect, it } from "vitest";
import { addDays, dayRange, daysBetween, monthEnd, todayIn, weekday, zonedTime } from "./dates";
import { isDue } from "./schedule";
import { habitStats } from "./streaks";

const T = "2026-12-08";
const ago = (n: number) => addDays(T, -n);
const set = (...ns: number[]) => new Set(ns.map(ago));

describe("dates", () => {
  it("uses Baghdad's calendar day, not UTC", () => {
    // 22:30 UTC on Dec 8 is already 01:30 on Dec 9 in Baghdad (UTC+3).
    expect(todayIn("Asia/Baghdad", new Date("2026-12-08T22:30:00Z"))).toBe("2026-12-09");
    expect(todayIn("Asia/Baghdad", new Date("2026-12-08T20:59:00Z"))).toBe("2026-12-08");
  });
  it("does day arithmetic", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(daysBetween(T, "2027-03-27")).toBe(109);
    expect(monthEnd("2027-02-10")).toBe("2027-02-28");
    expect(dayRange("2026-12-30", "2027-01-02")).toHaveLength(4);
  });
});

const daily = (start: string) => ({ startDay: start, frequency: "daily" as const, everyN: 1, days: "0123456" });

describe("habitStats", () => {
  const start = ago(60);

  it("counts a streak that includes today", () => {
    const s = habitStats(set(0, 1, 2), daily(start), T);
    expect(s).toMatchObject({ status: "done-today", current: 3 });
  });

  it("keeps yesterday's streak alive while today is still open", () => {
    const s = habitStats(set(1, 2, 3), daily(start), T);
    expect(s).toMatchObject({ status: "open", current: 3 });
  });

  it("ends the streak on a single missed day", () => {
    const s = habitStats(set(2, 3, 4), daily(start), T);
    expect(s).toMatchObject({ status: "broken", current: 0 });
  });

  it("stays at zero after more missed days", () => {
    const s = habitStats(set(3, 4), daily(start), T);
    expect(s).toMatchObject({ status: "broken", current: 0 });
  });

  it("does not let a scheduled-off day break an every-other-day streak", () => {
    const plan = { startDay: ago(4), frequency: "interval" as const, everyN: 2, days: "" };
    expect(isDue(plan, ago(4))).toBe(true);
    expect(isDue(plan, ago(3))).toBe(false);
    expect(isDue(plan, T)).toBe(true);
    const s = habitStats(new Set([ago(4), ago(2)]), plan, T);
    expect(s).toMatchObject({ status: "open", current: 2 });
  });

  it("breaks an every-other-day streak when a due day is missed", () => {
    const plan = { startDay: ago(4), frequency: "interval" as const, everyN: 2, days: "" };
    const s = habitStats(new Set([ago(4)]), plan, T);
    expect(s).toMatchObject({ status: "broken", current: 0 });
  });

  it("only counts the weekdays you picked", () => {
    const today = weekday(T);
    const plan = { startDay: ago(14), frequency: "days" as const, everyN: 1, days: String(today) };
    expect(isDue(plan, T)).toBe(true);
    expect(isDue(plan, ago(1))).toBe(false);
    const s = habitStats(new Set([ago(7)]), plan, T);
    expect(s).toMatchObject({ status: "open", current: 1 });
  });

  it("never counts days before the habit existed as misses", () => {
    expect(habitStats(new Set(), daily(T), T).status).toBe("new");
    expect(habitStats(new Set(), daily(ago(1)), T)).toMatchObject({ status: "broken", current: 0 });
  });

  it("finds the best streak", () => {
    expect(habitStats(set(1, 2, 10, 11, 12, 13, 20), daily(start), T).best).toBe(4);
  });

  it("computes last-30 without punishing an unfinished today", () => {
    const s = habitStats(new Set(dayRange(ago(29), ago(1))), daily(start), T);
    expect(s.last30).toBe(1);
  });

  it("turns a Baghdad clock time into the right instant", () => {
    expect(zonedTime("2026-12-09", "12:00", "Asia/Baghdad").toISOString()).toBe("2026-12-09T09:00:00.000Z");
  });
});
