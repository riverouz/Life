import { describe, expect, it } from "vitest";
import { ideasFor, IDEAS } from "./habitIdeas";
import { byWeekday, monthCells, moveMonth, stateOf, trueStart } from "./habitMonth";
import { displayName } from "./i18n";
import type { Schedule } from "./schedule";

describe("ready-made habits", () => {
  const all = IDEAS.flatMap((g) => g.ideas);
  it("never offer the same thing twice, in either language", () => {
    for (const k of [0, 1] as const) expect(new Set(all.map((i) => i.name[k])).size).toBe(all.length);
  });
  it("have real times and days, and every supplement has a time", () => {
    for (const i of all) {
      if (i.at || i.kind) expect(i.at).toMatch(/^([01]\d|2[0-3]):[0-5]\d$/);
      if (i.days) expect(i.days).toMatch(/^[0-6]{1,6}$/);
      expect(i.name[1]).toMatch(/[\u0600-\u06ff]/);
      expect(i.name[1]).not.toMatch(/[\u06f0-\u06f9\u0660-\u0669پچژگی]/);
    }
  });
  it("read in the language of whoever looks", () => {
    for (const i of all) expect(displayName(i.name[0], "ar")).not.toBe(i.name[0]);
  });
  it("aren't offered once they're on the list, and come back once put away", () => {
    const supp = IDEAS.find((g) => g.id === "supp")!;
    expect(ideasFor(supp, [{ name: "vitamin d", archived: false }]).some((i) => i.name[0] === "Vitamin D")).toBe(false);
    expect(ideasFor(supp, [{ name: "فيتامين د", archived: false }]).some((i) => i.name[0] === "Vitamin D")).toBe(false);
    expect(ideasFor(supp, [{ name: "Vitamin D", archived: true }]).some((i) => i.name[0] === "Vitamin D")).toBe(true);
  });
});

describe("a habit's month", () => {
  const s: Schedule = { startDay: "2026-12-07", frequency: "days", everyN: 1, days: "135", remindAt: null };
  const today = "2026-12-23", no = () => false; // a Wednesday
  it("tells a miss from a day off, today from the past, and what came before it", () => {
    const done = new Set(["2026-12-21", "2026-12-06"]);
    const is = (d: string, away = no as (x: string) => boolean) => stateOf(d, s, done, today, away);
    expect([is("2026-12-21"), is("2026-12-18"), is("2026-12-20"), is(today), is("2026-12-24"), is("2026-12-02")]).toEqual(["done", "missed", "off", "open", "ahead", "before"]);
    expect(is("2026-12-06")).toBe("done");
    expect(is("2026-12-18", () => true)).toBe("off");
  });
  it("lines its days up under a week that starts on Saturday", () => {
    const cells = monthCells("2026-12", 6); // the 1st is a Tuesday
    expect(cells.slice(0, 4)).toEqual([null, null, null, "2026-12-01"]);
    expect(cells).toHaveLength(34);
    expect(monthCells("2028-02", 6).filter(Boolean)).toHaveLength(29);
    expect([moveMonth("2026-12", 1), moveMonth("2026-01", -1)]).toEqual(["2027-01", "2025-12"]);
  });
  it("starts earlier once the days before it are filled in, and never across a gap", () => {
    const daily: Schedule = { ...s, startDay: "2026-12-20", frequency: "daily" };
    expect(trueStart(daily, new Set(["2026-12-19", "2026-12-18"]), no)).toBe("2026-12-18");
    expect(trueStart(daily, new Set(["2026-12-18"]), no)).toBe("2026-12-20");
    expect(trueStart(daily, new Set(["2026-12-18"]), (d) => d === "2026-12-19")).toBe("2026-12-18");
    expect(trueStart({ ...s, startDay: "2026-12-21" }, new Set(["2026-12-18"]), no)).toBe("2026-12-18"); // only Sunday and Saturday lie between
    expect(trueStart({ ...daily, frequency: "interval", everyN: 2 }, new Set(["2026-12-18"]), no)).toBe("2026-12-20");
  });
  it("counts each weekday on its own", () => {
    const by = byWeekday(s, new Set(["2026-12-07", "2026-12-14", "2026-12-21", "2026-12-09"]), today, no);
    expect(by[1]).toBe(1);
    expect(by[3]).toBeCloseTo(0.5); // today isn't over, so it isn't a miss
    expect(by[5]).toBe(0);
    expect(by[0]).toBeNull();
  });
});
