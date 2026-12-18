import { describe, expect, it } from "vitest";
import { dayMinute, mealTimes, nextUp, periodOf, planDay, timeOf, type DayClock } from "./timeline";
import type { TodoBase } from "./todo";

const clock: DayClock = { wake: "07:00", bed: "23:00", gym: "18:00", mealsPerDay: 2, mealsDone: 0 };
const item = (key: string, kind: TodoBase["kind"], extra: Partial<TodoBase> = {}): TodoBase => ({ key, kind, done: false, ...extra });

describe("the day's timeline", () => {
  it("puts each row at its real time", () => {
    expect(timeOf(item("s", "sleep"), clock)).toBe("07:00");
    expect(timeOf(item("w", "weight"), clock)).toBe("07:15");
    expect(timeOf(item("h", "habit", { time: "09:30" }), clock)).toBe("09:30");
    expect(timeOf(item("h", "habit", { part: "evening" }), clock)).toBe("20:00");
    expect(timeOf(item("v", "supp", { part: "evening" }), clock)).toBe("22:00");
    expect(timeOf(item("g", "workout"), clock)).toBe("18:00");
    expect(timeOf(item("n", "note"), clock)).toBe("22:15");
    expect(timeOf(item("water", "water"), clock)).toBeNull();
  });

  it("moves the meals row to the next meal you haven't logged", () => {
    expect(timeOf(item("m", "meals"), clock)).toBe("13:00");
    expect(timeOf(item("m", "meals"), { ...clock, mealsDone: 1 })).toBe("19:30");
    expect(mealTimes({ ...clock, mealsPerDay: 3 })).toEqual(["08:00", "13:30", "20:00"]);
    expect(mealTimes({ ...clock, ramadan: true, suhoor: "03:30", iftar: "18:10" })).toEqual(["03:30", "18:10"]);
  });

  it("names the part of the day", () => {
    expect(periodOf("07:00", "07:00")).toBe("morning");
    expect(periodOf("13:00", "07:00")).toBe("afternoon");
    expect(periodOf("18:00", "07:00")).toBe("evening");
    expect(periodOf("22:00", "07:00")).toBe("night");
    expect(periodOf("00:30", "07:00")).toBe("night");
  });

  it("keeps a bedtime after midnight at the end of the day", () => {
    expect(dayMinute("00:30", "07:00")).toBeGreaterThan(dayMinute("23:00", "07:00"));
    expect(dayMinute("06:00", "07:00")).toBeLessThan(dayMinute("07:00", "07:00"));
  });

  it("orders the day, marks what's behind now and picks the next thing", () => {
    const plan = planDay(
      [item("note", "note"), item("water", "water"), item("gym", "workout"), item("sleep", "sleep"), item("walk", "habit", { time: "12:00" })],
      clock,
      "11:00",
    );
    expect(plan.allDay.map((i) => i.key)).toEqual(["water"]);
    expect(plan.rows.map((r) => r.item.key)).toEqual(["sleep", "walk", "gym", "note"]);
    expect(plan.rows.map((r) => r.past)).toEqual([true, false, false, false]);
    expect(plan.nowAt).toBe(1);
    expect(plan.nextKey).toBe("walk");
    expect(plan.nowPeriod).toBe("morning");
  });

  it("has nothing next once the day's rows are all behind", () => {
    const plan = planDay([item("sleep", "sleep")], clock, "23:30");
    expect(plan.nextKey).toBeNull();
    expect(plan.nowAt).toBe(1);
    expect(plan.nowPeriod).toBe("night");
  });

  it("points the top of Today at the next open row, or the earliest one left behind", () => {
    const day = [item("water", "water"), item("sleep", "sleep", { done: true }), item("walk", "habit", { time: "12:00" }), item("gym", "workout")];
    expect(nextUp(day, clock, "11:00")).toMatchObject({ time: "12:00", late: false, item: { key: "walk" } });
    expect(nextUp(day, clock, "19:00")).toMatchObject({ time: "12:00", late: true, item: { key: "walk" } });
    expect(nextUp(day, clock, "01:30")).toMatchObject({ time: "12:00", late: false });
    expect(nextUp([item("water", "water")], clock, "11:00")).toBeNull();
    expect(nextUp([item("gym", "workout", { done: true })], clock, "11:00")).toBeNull();
  });
});
