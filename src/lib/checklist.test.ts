import { describe, expect, it } from "vitest";
import { checklistRows, cleanCheckState, progress } from "./checklist";

const empty = { done: [], hidden: [], custom: [] };

describe("the wedding checklist", () => {
  it("counts back from the date and keeps each role's own items", () => {
    const groom = checklistRows("2027-03-27", "groom", empty, []);
    expect(groom[0]).toMatchObject({ id: "guests", day: "2026-12-27" });
    expect(groom.some((r) => r.id === "car")).toBe(true);
    expect(groom.some((r) => r.id === "henna" || r.id === "dress")).toBe(false);
    const bride = checklistRows("2027-03-27", "bride", empty, []);
    expect(bride.some((r) => r.id === "henna")).toBe(true);
    expect(bride.some((r) => r.id === "car")).toBe(false);
  });
  it("merges the haircut and fitting dates in order without counting them as to-dos", () => {
    const rows = checklistRows("2027-03-27", "groom", { done: ["guests"], hidden: ["photo"], custom: [{ id: "c1", title: "Book the hall", day: "2027-01-10" }] }, [
      { id: "fit1", emoji: "🤵", from: "fitting", day: "2027-02-01" },
    ]);
    expect(rows.some((r) => r.id === "photo")).toBe(false);
    const ids = rows.map((r) => r.id);
    expect(ids.indexOf("c1")).toBeLessThan(ids.indexOf("fit1"));
    const p = progress(rows);
    expect(p.done).toBe(1);
    expect(p.total).toBe(rows.length - 1);
  });
  it("cleans what's stored", () => {
    expect(cleanCheckState({ done: ["a", 3], custom: [{ id: "x", title: "y", day: "bad" }] })).toEqual({ done: ["a"], hidden: [], custom: [] });
    expect(cleanCheckState(undefined)).toEqual(empty);
  });
});
