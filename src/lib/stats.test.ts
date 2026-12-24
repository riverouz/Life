import { describe, expect, it } from "vitest";
import { addDays, weekday } from "./dates";
import { byWeekday, links, scaleOf, summarize, type Factor } from "./stats";

const T = "2026-12-24";
const from = (f: (i: number) => number | null, n = 100) => new Map(Array.from({ length: n }, (_, i) => [addDays(T, -i), f(i)] as const).filter((x): x is [string, number] => x[1] !== null));

describe("summarize", () => {
  it("leaves today out of what grows until midnight, and keeps it for what doesn't", () => {
    const s = from((i) => (i === 0 ? 100 : 8000), 7);
    expect(summarize("steps", s, T, 7).avg).toBe(8000);
    expect(summarize("sleep", from((i) => (i === 0 ? 1 : 8), 7), T, 7).avg).toBe(7);
  });
  it("compares with the time before only when both hold enough days", () => {
    expect(summarize("sleep", from((i) => (i < 7 ? 8 : 7), 14), T, 7).delta).toBeCloseTo(1);
    expect(summarize("sleep", from((i) => (i < 7 ? 8 : 7), 9), T, 7).delta).toBeNull();
    expect(summarize("sleep", new Map([[T, 8]]), T, 7).delta).toBeNull();
  });
  it("finds the best day the right way round, and none where neither way is good", () => {
    const s = from((i) => 60 + i, 7);
    expect(summarize("heart", s, T, 7).best).toEqual({ day: T, value: 60 });
    expect(summarize("sleep", s, T, 7).best!.value).toBe(66);
    expect(summarize("weight", s, T, 7).best).toBeNull();
  });
  it("counts goal days, today too once it got there", () => {
    expect(summarize("steps", from((i) => (i % 2 ? 9000 : 3000), 7), T, 7, 8000)).toMatchObject({ hit: 3, noted: 7 });
    expect(summarize("steps", new Map([[T, 9000]]), T, 7, 8000)).toMatchObject({ hit: 1, noted: 1, avg: null });
  });
  it("turns three months into thirteen weeks that end today", () => {
    const { slots } = summarize("sleep", from(() => 7), T, 90);
    expect(slots).toHaveLength(13);
    expect(slots.at(-1)).toEqual({ from: addDays(T, -6), to: T, value: 7 });
  });
  it("is empty and quiet with nothing noted", () => {
    expect(summarize("mood", new Map(), T, 30)).toMatchObject({ avg: null, prev: null, best: null, noted: 0 });
  });
});

it("tells weekdays apart, and says nothing about one it hardly knows", () => {
  const s = from((i) => (weekday(addDays(T, -i)) === 5 ? 9 : weekday(addDays(T, -i)) === 1 && i > 10 ? null : 7), 90);
  const w = byWeekday("sleep", s, T);
  expect(w[5]).toBe(9);
  expect(w[0]).toBe(7);
  expect(w[1]).toBeNull();
});

describe("links", () => {
  const every = (n: number): Factor => ({ id: `every${n}`, on: (d) => weekday(d) % n === 0 });
  it("finds what the night after was better for", () => {
    // Longer nights after a day the factor was on.
    const f = every(3), s = from((i) => (f.on(addDays(T, -i - 1)) ? 8 : 6.5) + ((i * 7) % 5) / 10, 60);
    const [top] = links("sleep", s, [f], T);
    expect(top.id).toBe("every3");
    expect(top.withAvg - top.without).toBeGreaterThan(1);
  });
  it("says nothing about noise, about too few days, or about what isn't a result", () => {
    const noise = from((i) => 7 + ((i * 37) % 11) / 10, 60);
    expect(links("sleep", noise, [every(2), every(3)], T)).toEqual([]);
    expect(links("sleep", from(() => 8, 8), [every(3)], T)).toEqual([]);
    expect(links("water", from((i) => i % 9), [every(3)], T)).toEqual([]);
  });
  it("a lower heart rate is the better one", () => {
    const f = every(3), s = from((i) => (f.on(addDays(T, -i - 1)) ? 56 : 62) + (i % 3), 60);
    expect(links("heart", s, [f], T)[0].withAvg).toBeLessThan(59);
  });
});

it("bars stand on zero and lines get air", () => {
  expect(scaleOf("steps", [100, 200], 300)).toEqual({ lo: 0, hi: 300 });
  const { lo, hi } = scaleOf("weight", [90, 92]);
  expect(lo).toBeLessThan(90);
  expect(hi).toBeGreaterThan(92);
  expect(scaleOf("steps", [])).toEqual({ lo: 0, hi: 1 });
});
