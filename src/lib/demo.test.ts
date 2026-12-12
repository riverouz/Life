import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { db } from "./db";
import { demoWeight, seedDemo, seeded, wantsDemo } from "./demo";

describe("sample book", () => {
  it("is the same every time", () => {
    const a = seeded(7);
    const b = seeded(7);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
  });
  it("weight trends down over seven weeks", () => {
    const r = seeded(1);
    expect(demoWeight(49, r)).toBeLessThan(demoWeight(0, r));
  });
  it("only opens with ?demo=1", () => {
    expect(wantsDemo("?demo=1")).toBe(true);
    expect(wantsDemo("?demo=0")).toBe(false);
    expect(wantsDemo("")).toBe(false);
  });
  it("fills the book without marking anything for upload", async () => {
    await seedDemo("2026-12-12");
    expect(await db.weights.count()).toBeGreaterThan(20);
    expect(await db.sets.count()).toBeGreaterThan(10);
    expect((await db.weights.toArray()).every((w) => w.dirty === 0)).toBe(true);
    expect((await db.settings.get("me"))?.journeyStart).toBe("2026-10-24");
  });
});
