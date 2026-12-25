import { describe, expect, it } from "vitest";
import { lead, marksOf, shareOf, sumOf } from "./monthLook";
import type { Schedule } from "./schedule";

const daily: Schedule = { frequency: "daily", everyN: 1, days: "", startDay: "2026-11-01", remindAt: null } as unknown as Schedule;
const never = () => false;

describe("a habit's month", () => {
  it("starts its rows on Saturday", () => {
    expect(lead("2026-12-01")).toBe(3); // a Tuesday
    expect(lead("2026-08-01")).toBe(0); // a Saturday
  });
  it("joins days that follow each other, but never across the end of a row", () => {
    const done = new Set(["2026-12-03", "2026-12-04", "2026-12-05"]);
    const m = marksOf("2026-12-01", daily, done, "2026-12-10", never), at = (n: number) => m[n - 1];
    expect(at(3)).toMatchObject({ is: "done", from: false, to: true });
    expect(at(4)).toMatchObject({ from: true, to: false }); // Friday closes the row
    expect(at(5)).toMatchObject({ from: false, to: false }); // Saturday opens the next
    expect(at(2).is).toBe("missed");
    expect(at(10).is).toBe("open");
    expect(at(11).is).toBe("ahead");
  });
  it("counts what was asked, and a run goes on over a day that wasn't", () => {
    const is = (...x: string[]) => x.map((y) => ({ is: y as "done" }));
    expect(sumOf(is("done", "off", "done", "missed", "done", "open", "ahead"))).toEqual({ kept: 3, due: 4, run: 2 });
    expect(sumOf(is("ahead"))).toEqual({ kept: 0, due: 0, run: 0 });
  });
});
it("adds a month of shares up", () => {
  expect(shareOf([1, 1, null, 1, 0.5, 1])).toEqual({ avg: 0.9, full: 4, run: 3 });
  expect(shareOf([null, null])).toEqual({ avg: null, full: 0, run: 0 });
});
