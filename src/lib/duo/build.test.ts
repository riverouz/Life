import { describe, expect, it } from "vitest";
import { BUILD_FROM, BULBS, CAKE, CHAIRS, GIFTS, GUESTS, isNew, standing } from "./build";
import { ARCH, hillAt } from "./garden";

const all = [...BULBS, ...CHAIRS, ...GUESTS].map((x) => x.at).concat(CAKE.at, GIFTS.at);
describe("the wedding on the hill", () => {
  it("brings something new at least every third day until the last one", () => {
    const days = [...new Set(all)].sort((a, b) => b - a);
    expect(days[0]).toBeLessThanOrEqual(BUILD_FROM);
    expect(days.at(-1)).toBe(1);
    for (let i = 1; i < days.length; i++) expect(days[i - 1] - days[i], `${days[i - 1]} to ${days[i]}`).toBeLessThanOrEqual(4);
  });
  it("starts with a few lights and has everything on the day", () => {
    const n = (left: number) => all.filter(standing(left)).length;
    expect(all.filter(standing(null))).toHaveLength(0);
    expect(n(140)).toBe(0);
    expect(BULBS.filter((b) => standing(93)(b.at)).length).toBeGreaterThanOrEqual(3);
    expect(n(0)).toBe(all.length);
    for (let d = 100; d > 0; d--) expect(n(d - 1)).toBeGreaterThanOrEqual(n(d));
  });
  it("nobody sits down before there is a chair", () => {
    GUESTS.forEach((g, i) => { expect(CHAIRS[i].at).toBeGreaterThan(g.at); expect([CHAIRS[i].x, CHAIRS[i].y]).toEqual([g.x, g.y]); });
  });
  it("keeps clear of the arch and near the skyline, the same on both sides", () => {
    for (const c of CHAIRS) { expect(Math.abs(c.x - ARCH.x)).toBeGreaterThan(110); expect(c.y - hillAt(c.x)).toBeLessThan(23); }
    expect(CHAIRS.filter((c) => c.right)).toHaveLength(CHAIRS.length / 2);
  });
  it("stays up for a week after, then only the lights", () => {
    expect(all.filter(standing(-7))).toHaveLength(all.length);
    expect(all.filter(standing(-8))).toHaveLength(BULBS.length);
  });
  it("knows what turned up since the last look", () => {
    expect(isNew(97, 97, 95)).toBe(false);
    expect(isNew(95, 97, 95)).toBe(true);
    expect(isNew(93, 97, 95)).toBe(false);
    expect(isNew(97, null, 95)).toBe(true);
  });
});
