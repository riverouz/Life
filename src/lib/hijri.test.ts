import { describe, expect, it } from "vitest";
import { hijriLabel, hijriOf, ramadanPhase } from "./hijri";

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
