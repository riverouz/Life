import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { areaOf, bounds, clean, smooth, stretch, within, type Mask, type P } from "./cut";
import { readNet, run, SIDE, widen } from "./net";

const mask = (rows: string[]): Mask => ({ w: rows[0].length, h: rows.length, a: Float32Array.from(rows.join("").split("").map((c) => (c === "#" ? 1 : 0))) });
const rows = (m: Mask) => Array.from({ length: m.h }, (_, y) => Array.from(m.a.slice(y * m.w, (y + 1) * m.w), (v) => (v > 0.5 ? "#" : ".")).join(""));
const big = (m: Mask, k: number): Mask => ({ w: m.w * k, h: m.h * k, a: Float32Array.from({ length: m.w * m.h * k * k }, (_, i) => m.a[Math.floor(Math.floor(i / (m.w * k)) / k) * m.w + Math.floor((i % (m.w * k)) / k)]) });

describe("cutting a photo", () => {
  it("reads half floats", () => {
    expect([...widen(Uint16Array.from([0, 0x3c00, 0xc000, 0x3555, 0x0001]))].map((v) => Math.round(v * 1e8) / 1e8)).toEqual([0, 1, -2, 0.33325195, 6e-8]);
  });
  it("has weights for every step, and nothing left over", () => {
    const plan = JSON.parse(readFileSync("public/cut/net.json", "utf8")), bin = readFileSync("public/cut/net.bin"), net = readNet(plan, bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.length));
    const used = net.steps.reduce((n, s) => n + (s.w?.[1] ?? 0) + (s.b?.[1] ?? 0), 0);
    expect(used).toBe(net.weights.length);
    expect(net.weights.every(Number.isFinite)).toBe(true);
  });
  it("finds nobody in an empty picture", async () => {
    const plan = JSON.parse(readFileSync("public/cut/net.json", "utf8")), bin = readFileSync("public/cut/net.bin"), net = readNet(plan, bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.length));
    const out = await run(net, new Float32Array(SIDE * SIDE * 3).fill(0.6), async () => {});
    expect(out.length).toBe(SIDE * SIDE);
    expect(out.reduce((n, v) => n + (v > 0.5 ? 1 : 0), 0) / out.length).toBeLessThan(0.1);
  });
  it("drops crumbs, closes pinholes, and leaves a real gap open", () => {
    const m = big(mask(["##########..", "#........#..", "#........#..", "##########..", "##########.#", "##########.."]), 20);
    m.a[(90 * m.w) + 30] = 0; // one pixel missing in the middle of somebody
    const out = clean(m);
    expect(out.a[90 * m.w + 30]).toBe(1);
    expect(out.a[90 * m.w + 230]).toBe(0);
    expect(out.a[40 * m.w + 100]).toBe(0);
  });
  it("lays a look from close by back in its place", () => {
    const m = stretch(new Float32Array(16).fill(1), { x: 2, y: 1, w: 4, h: 4 }, 8, 6, 4);
    expect(rows(m)).toEqual(["........", "..####..", "..####..", "..####..", "..####..", "........"]);
    expect(bounds(m.a, 8, 6)).toEqual({ x0: 2, y0: 1, x1: 5, y1: 4 });
  });
  it("keeps the person inside a finger's line, or all of it when nobody is there", () => {
    const line = big(mask(["......", ".####.", ".####.", "......"]), 10), found = big(mask(["......", "..####", "..####", "..####"]), 10), far = big(mask(["......", "......", "......", ".....#"]), 10);
    expect(bounds(within(line, found).a, 60, 40)).toEqual({ x0: 20, y0: 10, x1: 49, y1: 29 });
    expect(within(line, far)).toBe(line);
    expect(within(line, null)).toBe(line);
  });
  it("rounds off a finger's line without shrinking it much", () => {
    const sq: P[] = [[0, 0], [100, 0], [100, 100], [0, 100]], r = smooth(sq);
    expect(r).toHaveLength(96);
    expect(areaOf(r)).toBeGreaterThan(9700);
    expect(areaOf(r)).toBeLessThanOrEqual(10000);
  });
});
