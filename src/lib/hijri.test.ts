import { describe, expect, it } from "vitest";
import { hijriLabel, hijriOf, hijriShort, occasionOf, ramadanPhase } from "./hijri";
import { addDays } from "./dates";

describe("hijri", () => {
  it("reads the Umm al-Qura date", () => {
    expect(hijriOf("2027-02-08")).toEqual({ y: 1448, m: 9, d: 1 });
  });
  it("knows when Ramadan is near, here, and over", () => {
    expect(ramadanPhase("2027-01-20")).toBeNull();
    expect(ramadanPhase("2027-02-03")).toEqual({ phase: "soon", inDays: 5, year: 1448 });
    expect(ramadanPhase("2027-02-20")).toEqual({ phase: "during", day: 13, year: 1448 });
    expect(ramadanPhase("2027-03-10")).toEqual({ phase: "eid", year: 1448 });
    expect(ramadanPhase("2027-03-20")).toBeNull();
  });
});

describe("hijri label", () => {
  it("names the month in both languages", () => {
    const en = hijriLabel("2027-03-27", "en");
    const ar = hijriLabel("2027-03-27", "ar");
    expect(en).toMatch(/Shawwal 1448$/);
    expect(ar).toMatch(/شوال 1448$/);
  });
});

describe("occasionOf", () => {
  it("Fridays get their greeting, other days none", () => {
    expect(occasionOf("2026-12-11")).toBe("friday");
    expect(occasionOf("2026-12-12")).toBeNull();
  });
  it("the first of Shawwal is Eid, and Eid wins over Friday", () => {
    let day = "2027-03-01";
    while (hijriOf(day)?.m !== 10) day = addDays(day, 1);
    expect(occasionOf(day)).toBe("eidFitr");
    expect(occasionOf(addDays(day, -1))).toBe("ramadan");
  });
  it("gives a short hijri date with no year", () => {
    const short = hijriShort("2026-12-11", "en");
    expect(short).toMatch(/^\d{1,2} [A-Za-z' ]+$/);
    expect(hijriLabel("2026-12-11", "en")?.startsWith(short ?? "x")).toBe(true);
  });
});
