import { describe, expect, it } from "vitest";
import {
  fatByDay,
  inBedOnTime,
  kmByDay,
  oxygenByMorning,
  nights,
  standHoursByDay,
  walkDaysAnyTime,
  wokeOnTime,
  importFrom,
  machineFor,
  mayWrite,
  restingByDay,
  sleepByDay,
  stepsByDay,
  uuidFor,
  walkDays,
  watchSets,
  weightByDay,
} from "./health";

const TZ = "Asia/Baghdad"; // UTC+3, no daylight saving

describe("sleepByDay", () => {
  it("credits a night to the morning it ended, minus awake time", () => {
    const m = sleepByDay(
      [
        {
          startDate: "2026-12-08T20:30:00Z", // 23:30 local on the 8th
          endDate: "2026-12-09T04:00:00Z", // 07:00 local on the 9th
          value: 450,
          stages: [
            { stage: "light", durationMinutes: 300 },
            { stage: "awake", durationMinutes: 25 },
            { stage: "deep", durationMinutes: 125 },
          ],
        },
      ],
      TZ,
    );
    expect([...m]).toEqual([["2026-12-09", 7]]); // 425 min → 7.08 h → 7
  });

  it("adds a split night together, ignores afternoon naps and blips", () => {
    const m = sleepByDay(
      [
        { startDate: "2026-12-09T21:00:00Z", endDate: "2026-12-10T00:30:00Z", value: 210 }, // 00:00–03:30
        { startDate: "2026-12-10T01:00:00Z", endDate: "2026-12-10T04:00:00Z", value: 180 }, // 04:00–07:00
        { startDate: "2026-12-10T11:00:00Z", endDate: "2026-12-10T12:00:00Z", value: 60 }, // 15:00 nap
        { startDate: "2026-12-10T05:00:00Z", endDate: "2026-12-10T05:20:00Z", value: 20 }, // 20-min doze
      ],
      TZ,
    );
    expect(m.get("2026-12-10")).toBe(6.5);
  });
});

describe("late nights", () => {
  it("counts a 3:12 AM to 11:59 AM Samsung night as last night, minus the awake stages", () => {
    const m = sleepByDay(
      [
        {
          startDate: "2026-12-11T00:12:00Z", // 03:12 Baghdad
          endDate: "2026-12-11T08:59:00Z", // 11:59 Baghdad
          value: 527,
          stages: [
            { stage: "awake", durationMinutes: 29 },
            { stage: "deep", durationMinutes: 166 },
            { stage: "rem", durationMinutes: 133 },
            { stage: "light", durationMinutes: 199 },
          ],
        },
      ],
      TZ,
    );
    expect([...m]).toEqual([["2026-12-11", 8.25]]);
  });

  it("keeps a long sleep that ends after 3 PM, but not one that ends in the evening", () => {
    const m = sleepByDay(
      [
        { startDate: "2026-12-11T01:00:00Z", endDate: "2026-12-11T12:30:00Z", value: 690 }, // 04:00–15:30
        { startDate: "2026-12-12T13:00:00Z", endDate: "2026-12-12T17:30:00Z", value: 270 }, // 16:00–20:30
      ],
      TZ,
    );
    expect([...m]).toEqual([["2026-12-11", 11.5]]);
  });
});

describe("watchSets", () => {
  it("maps workouts onto gym machines and skips tiny ones", () => {
    const sets = watchSets(
      [
        { workoutType: "runningTreadmill", duration: 1500, startDate: "2026-12-09T15:00:00Z", endDate: "", platformId: "a" },
        { workoutType: "walking", duration: 900, startDate: "2026-12-09T09:10:00Z", endDate: "" },
        { workoutType: "badminton", duration: 1800, startDate: "2026-12-09T17:00:00Z", endDate: "", platformId: "c" },
        { workoutType: "walking", duration: 60, startDate: "2026-12-09T10:00:00Z", endDate: "", platformId: "d" },
      ],
      TZ,
    );
    expect(sets.map((s) => [s.machine.name, s.minutes, s.day])).toEqual([
      ["Treadmill", 25, "2026-12-09"],
      ["Walk", 15, "2026-12-09"],
      ["Watch workout", 30, "2026-12-09"],
    ]);
    expect(sets[1].sourceKey).toBe("walking|2026-12-09T09:10:00Z"); // no platform id: still stable
    expect(machineFor("bikingStationary").name).toBe("Exercise bike");
  });
});

describe("walkDays", () => {
  const walk = (start: string, s = 600) => ({ workoutType: "walking", duration: s, startDate: start, endDate: "" });
  it("counts a walk or a burst of steps within four hours of the pill", () => {
    const days = walkDays(
      [
        walk("2026-12-07T09:20:00Z"), // 12:20 local ✓
        walk("2026-12-08T05:00:00Z"), // 08:00 local, before the pill ✗
        walk("2026-12-08T14:00:00Z"), // 17:00 local, too late ✗
        walk("2026-12-08T10:00:00Z", 120), // 2 minutes ✗
      ],
      [
        { value: 850, startDate: "2026-12-09T10:00:00Z" }, // 13:00 local, 850 steps ✓
        { value: 300, startDate: "2026-12-10T10:00:00Z" }, // desk hour ✗
      ],
      TZ,
      "12:00",
    );
    expect([...days].sort()).toEqual(["2026-12-07", "2026-12-09"]);
  });
});

describe("steps, resting heart rate, weight", () => {
  it("buckets by local day", () => {
    expect(stepsByDay([{ value: 6240.4, startDate: "2026-12-08T21:00:00Z" }], TZ).get("2026-12-09")).toBe(6240);
    const hr = restingByDay(
      [
        { value: 61, startDate: "2026-12-09T03:00:00Z" },
        { value: 64, startDate: "2026-12-09T15:00:00Z" },
        { value: 0, startDate: "2026-12-09T16:00:00Z" },
      ],
      TZ,
    );
    expect(hr.get("2026-12-09")).toBe(63);
    const w = weightByDay(
      [
        { value: 103.27, startDate: "2026-12-09T16:00:00Z" },
        { value: 102.81, startDate: "2026-12-09T04:00:00Z" },
      ],
      TZ,
    );
    expect(w.get("2026-12-09")).toBe(103.3); // the day's last weigh-in
  });
});

describe("mayWrite", () => {
  it("fills empty days and refreshes its own values, never yours", () => {
    expect(mayWrite(undefined, undefined)).toBe(true); // nothing there
    expect(mayWrite(null, undefined)).toBe(true); // you cleared your own entry
    expect(mayWrite(6.5, 6.5)).toBe(true); // still the watch's value
    expect(mayWrite(7, undefined)).toBe(false); // you typed it
    expect(mayWrite(7, 6.5)).toBe(false); // you changed the watch's value
    expect(mayWrite(null, 6.5)).toBe(false); // you cleared the watch's value
  });
});

describe("importFrom", () => {
  it("looks back 30 days the first time, then overlaps by 3", () => {
    expect(importFrom("2026-12-10", null)).toBe("2026-11-11");
    expect(importFrom("2026-12-10", "2026-12-09")).toBe("2026-12-06");
    expect(importFrom("2026-12-10", "2026-09-01")).toBe("2026-11-11");
  });
});

describe("uuidFor", () => {
  it("is a stable, valid UUID", async () => {
    const a = await uuidFor("x");
    expect(a).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-8[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(await uuidFor("x")).toBe(a);
    expect(await uuidFor("y")).not.toBe(a);
  });
});

describe("watch fills stand-ups, wake-up and bedtime", () => {
  const TZ2 = "Asia/Baghdad";
  it("counts hours with movement as stand-ups", () => {
    const hour = (h: number, v: number) => ({ value: v, startDate: `2026-12-10T${String(h - 3).padStart(2, "0")}:00:00Z` });
    const m = standHoursByDay([hour(9, 300), hour(10, 50), hour(11, 121), hour(14, 2000)], TZ2);
    expect(m.get("2026-12-10")).toBe(3);
  });
  it("reads when you woke and fell asleep", () => {
    // Asleep 00:10 to 06:55 Baghdad time.
    const [n] = nights([{ startDate: "2026-12-09T21:10:00Z", endDate: "2026-12-10T03:55:00Z", value: 405, stages: [{ stage: "deep", durationMinutes: 70 }] }], TZ2);
    expect(n).toMatchObject({ wakeDay: "2026-12-10", wake: "06:55", bedDay: "2026-12-09", bedMin: 1450, deep: 70 });
    expect(inBedOnTime(n.bedMin, "00:00")).toBe(true);
    expect(inBedOnTime(n.bedMin, "23:00")).toBe(false);
    expect(wokeOnTime(n.wake, "07:00")).toBe(true);
    expect(wokeOnTime("08:10", "07:00")).toBe(false);
    expect(wokeOnTime("23:50", "00:10")).toBe(true);
  });
  it("finds a proper walk at any time of day", () => {
    const d = walkDaysAnyTime([{ workoutType: "walking", duration: 1260, startDate: "2026-12-10T15:00:00Z", endDate: "2026-12-10T15:21:00Z" }], [{ value: 900, startDate: "2026-12-11T10:00:00Z" }], TZ2, 20);
    expect([...d]).toEqual(["2026-12-10"]);
  });
});

describe("distance, blood oxygen and body fat", () => {
  const TZ3 = "Asia/Baghdad";
  it("turns meters into km per day", () => {
    expect(kmByDay([{ value: 4321, startDate: "2026-12-10T05:00:00Z" }], TZ3).get("2026-12-10")).toBe(4.3);
  });
  it("gives overnight blood oxygen to the morning, and skips daytime checks", () => {
    const m = oxygenByMorning(
      [
        { value: 95, startDate: "2026-12-09T20:30:00Z" }, // 23:30, counts for Dec 10
        { value: 97, startDate: "2026-12-10T01:00:00Z" }, // 04:00
        { value: 99, startDate: "2026-12-10T11:00:00Z" }, // 14:00 spot check
      ],
      TZ3,
    );
    expect(m.get("2026-12-10")).toBe(96);
    expect(m.size).toBe(1);
  });
  it("keeps the last body-fat reading of a day", () => {
    const m = fatByDay([{ value: 24.44, startDate: "2026-12-10T05:00:00Z" }, { value: 24.1, startDate: "2026-12-10T06:00:00Z" }, { value: 90, startDate: "2026-12-11T06:00:00Z" }], TZ3);
    expect(m.get("2026-12-10")).toBe(24.1);
    expect(m.has("2026-12-11")).toBe(false);
  });
});
