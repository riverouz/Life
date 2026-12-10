import { describe, expect, it } from "vitest";
import { addDays, dayRange, daysBetween, monthEnd, todayIn } from "./dates";
import { agenda } from "./schedule";
import { habitStats, statusLine } from "./streaks";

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

describe("habitStats", () => {
  const start = ago(60);

  it("counts a streak that includes today", () => {
    const s = habitStats(set(0, 1, 2), start, T);
    expect(s).toMatchObject({ status: "done-today", current: 3, missedInARow: 0 });
  });

  it("keeps yesterday's streak alive while today is still open", () => {
    const s = habitStats(set(1, 2, 3), start, T);
    expect(s).toMatchObject({ status: "on-track", current: 3, missedInARow: 0 });
  });

  it("ends the streak when a due day is missed", () => {
    const s = habitStats(set(2, 3, 4), start, T);
    expect(s.status).toBe("missed-once");
    expect(s.current).toBe(0);
    expect(statusLine(s)).toBe("Yesterday slipped. Today is new.");
    expect(statusLine(s, "ar")).toBe("فات الأمس. اليوم بداية جديدة.");
    expect(s.chain).toBe(0);
  });

  it("stays at zero after two missed days", () => {
    const s = habitStats(set(3, 4), start, T);
    expect(s).toMatchObject({ status: "missed-twice", missedInARow: 2, chain: 0, current: 0 });
    expect(statusLine(s)).toBe("A couple of days off. One tap starts again.");
    expect(statusLine(s, "ar")).toBe("فاتت بضعة أيام. ضغطة واحدة تعيدك.");
  });

  it("counts only the days in a row, so a miss in the middle starts over", () => {
    const s = habitStats(set(0, 1, 3, 4, 6), start, T);
    expect(s.current).toBe(2);
    expect(s.chain).toBe(2);
  });

  it("never counts days before the habit existed as misses", () => {
    expect(habitStats(new Set(), T, T).status).toBe("new");
    expect(habitStats(new Set(), ago(1), T)).toMatchObject({ status: "missed-once", missedInARow: 1 });
  });

  it("finds the best streak", () => {
    expect(habitStats(set(1, 2, 10, 11, 12, 13, 20), start, T).best).toBe(4);
  });

  it("computes last-30 without punishing an unfinished today", () => {
    const s = habitStats(new Set(dayRange(ago(29), ago(1))), start, T);
    expect(s.last30).toBe(1);
  });

  it("lists timed habits that are due, earliest first", () => {
    const habits = [
      { id: "late", name: "Walk", emoji: "🚶", startDay: ago(3), remindAt: "18:00", frequency: "daily" as const, everyN: 1, days: "0123456" },
      { id: "off", name: "Gym", emoji: "🏋️", startDay: ago(3), remindAt: "09:00", frequency: "days" as const, everyN: 1, days: "1" },
      { id: "early", name: "Water", emoji: "💧", startDay: ago(3), remindAt: "10:00", frequency: "daily" as const, everyN: 1, days: "0123456" },
    ];
    const items = agenda(habits as never, T, (id) => id === "early");
    expect(items.map((i) => i.id)).toEqual(["early", "late"]);
    expect(items[0].done).toBe(true);
  });

  it("keeps a streak across days you marked away", () => {
    const paused = new Set([ago(1)]);
    const s = habitStats(set(2, 3), start, T, undefined, (d) => paused.has(d));
    expect(s.current).toBe(2);
    expect(s.missedInARow).toBe(0);
    expect(s.status).toBe("on-track");
  });

  it("does not treat an off day as a miss", () => {
    const plan = { frequency: "interval" as const, everyN: 2, days: "" };
    const s = habitStats(new Set([ago(4), ago(2)]), ago(4), T, plan);
    expect(s.status).toBe("on-track");
    expect(s.current).toBe(2);
  });
});
