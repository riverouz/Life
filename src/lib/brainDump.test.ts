import { describe, expect, it } from "vitest";
import { sortDump, sortLine, tasksFor, tasksOf } from "./brainDump";

const TODAY = "2026-12-19"; // a Saturday

describe("sortLine", () => {
  it("turns weekdays and a time into a habit", () => {
    expect(sortLine("gym mon wed fri 7am", TODAY)).toEqual({ kind: "habit", name: "Gym", emoji: "🏋️", days: "135", time: "07:00" });
  });
  it("reads every day and daily as all week", () => {
    expect(sortLine("read 10 pages every day", TODAY)).toMatchObject({ kind: "habit", name: "Read 10 pages", days: "0123456", time: null });
    expect(sortLine("walk daily at 6pm", TODAY)).toMatchObject({ kind: "habit", days: "0123456", time: "18:00" });
  });
  it("makes one weekday a task on the next such day", () => {
    expect(sortLine("dentist tue 4pm", TODAY)).toEqual({ kind: "task", title: "Dentist", emoji: "🦷", day: "2026-12-22", time: "16:00" });
  });
  it("puts a line with no day on today, and tomorrow on tomorrow", () => {
    expect(sortLine("call the tailor", TODAY)).toMatchObject({ kind: "task", title: "Call the tailor", day: TODAY, time: null });
    expect(sortLine("buy flowers tomorrow 19:30", TODAY)).toMatchObject({ kind: "task", title: "Buy flowers", day: "2026-12-20", time: "19:30" });
  });
  it("keeps numbers that are not times in the title", () => {
    expect(sortLine("read 10 pages", TODAY)).toMatchObject({ kind: "task", title: "Read 10 pages", time: null });
  });
  it("every monday is a habit even with one day", () => {
    expect(sortLine("every monday call mom", TODAY)).toMatchObject({ kind: "habit", days: "1", name: "Call mom" });
  });
  it("reads Arabic days, times and digits", () => {
    expect(sortLine("النادي السبت والاثنين الساعة ٧ صباحًا", TODAY)).toMatchObject({ kind: "habit", days: "16", time: "07:00", emoji: "🏋️" });
    expect(sortLine("طبيب الأسنان الثلاثاء 4 مساءً", TODAY)).toMatchObject({ kind: "task", day: "2026-12-22", time: "16:00", title: "طبيب الأسنان" });
    expect(sortLine("المشي كل يوم", TODAY)).toMatchObject({ kind: "habit", days: "0123456", name: "المشي" });
    expect(sortLine("اتصل بالخياط غدًا", TODAY)).toMatchObject({ kind: "task", day: "2026-12-20", title: "اتصل بالخياط" });
  });
  it("skips empty lines", () => {
    expect(sortDump("gym mon wed 7am\n\n  \ndentist tue 4pm", TODAY)).toHaveLength(2);
  });
});

describe("tasks", () => {
  const rows = [
    { id: "a", day: TODAY, data: { title: "Dentist", time: "16:00", done: false } },
    { id: "b", day: "2026-12-17", data: { title: "Old one", done: false } },
    { id: "c", day: "2026-12-17", data: { title: "Done old", done: true } },
    { id: "d", day: "2026-12-01", data: { title: "Too old", done: false } },
    { id: "e", day: "2026-12-20", data: { title: "Tomorrow", done: false } },
  ];
  it("shows today's and carries undone ones from the last week", () => {
    expect(tasksFor(tasksOf(rows), TODAY).map((x) => x.id)).toEqual(["a", "b"]);
  });
});
