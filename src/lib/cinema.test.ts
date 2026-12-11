import { describe, expect, it } from "vitest";
import { chapter, countAt, easeOut, flashFor, shouldRunTitles, titlesFrom } from "./cinema";

describe("cinema", () => {
  it("eases from 0 to 1 and stays inside", () => {
    expect(easeOut(0)).toBe(0);
    expect(easeOut(1)).toBe(1);
    expect(easeOut(0.5)).toBeGreaterThan(0.5);
    expect(easeOut(-1)).toBe(0);
    expect(easeOut(2)).toBe(1);
  });
  it("counts to the exact figure, with decimals", () => {
    expect(countAt(87, 0, 1)).toBe("87");
    expect(countAt(7.5, 1, 1)).toBe("7.5");
    expect(countAt(87, 0, 0)).toBe("0");
    expect(Number(countAt(87, 0, 0.5))).toBeGreaterThan(43);
  });
  it("counts down when it starts above the figure", () => {
    expect(countAt(106, 0, 0, 132)).toBe("132");
    expect(countAt(106, 0, 1, 132)).toBe("106");
    const mid = Number(countAt(106, 0, 0.5, 132));
    expect(mid).toBeLessThan(132);
    expect(mid).toBeGreaterThan(106);
  });
  it("flashes for logs, flares for a full day, stays still for a pet", () => {
    expect(flashFor("water")).toBe("sweep");
    expect(flashFor("tick")).toBe("sweep");
    expect(flashFor("all")).toBe("flare");
    expect(flashFor("pet")).toBeNull();
    expect(flashFor("breathe")).toBeNull();
  });
  it("opens with titles once a day, only before the wedding and never over something else", () => {
    const base = { left: 106, quiet: false, reduce: false, seenToday: false, blocked: false };
    expect(shouldRunTitles(base)).toBe(true);
    expect(shouldRunTitles({ ...base, seenToday: true })).toBe(false);
    expect(shouldRunTitles({ ...base, left: 0 })).toBe(false);
    expect(shouldRunTitles({ ...base, quiet: true })).toBe(false);
    expect(shouldRunTitles({ ...base, reduce: true })).toBe(false);
    expect(shouldRunTitles({ ...base, blocked: true })).toBe(false);
  });
  it("starts the countdown a little above today's number", () => {
    expect(titlesFrom(106)).toBe(133);
    expect(titlesFrom(3)).toBe(9);
    expect(titlesFrom(400)).toBe(440);
  });
  it("pads chapter numbers", () => {
    expect(chapter(2)).toBe("02");
    expect(chapter(12)).toBe("12");
  });
});
