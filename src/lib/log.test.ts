import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import { addStand, addWater, ensureSeed, logWaist, logWeight, setMood, setSleep } from "./actions";
import { db } from "./db";
import { dayOf } from "./duo/share";
import { putEntry, removeEntry } from "./entries";
import { clock, step } from "./log";
import { keepMeal } from "./plates";

describe("plus and minus", () => {
  it("lands on the step's own grid", () => {
    expect(step(82.4, 0.1, 1, 20, 400)).toBe(82.5);
    expect(step(82.43, 0.1, -1, 20, 400)).toBe(82.3);
    expect(step(7.5, 0.25, -1, 0.5, 16)).toBe(7.25);
    expect(step(6.8333, 0.25, 1, 0.5, 16)).toBe(7);
  });
  it("stays within its limits, and forty presses don't drift", () => {
    expect(step(16, 0.25, 1, 0.5, 16)).toBe(16);
    let kg = 82.4;
    for (let i = 0; i < 40; i++) kg = step(kg, 0.1, -1, 20, 400);
    expect(kg).toBe(78.4);
  });
  it("shows hours as a clock does", () => {
    expect(clock(7.25)).toBe("7:15");
    expect(clock(6.999)).toBe("7:00");
  });
});

describe("what a day holds for the other one", () => {
  const day = "2026-12-23";
  beforeEach(async () => {
    await Promise.all(db.tables.map((t) => t.clear()));
    await ensureSeed(day);
  });
  it("has every number from the log and never what was written", async () => {
    await Promise.all([addWater(day, 5), addStand(day, 3), logWeight(day, 82.1), logWaist(day, 91), setMood(day, 4), setSleep(day, 7.25)]);
    const tea = await putEntry({ kind: "drink", day, data: { type: "tea" } });
    await putEntry({ kind: "drink", day, data: { type: "coffee" } });
    await removeEntry(tea.id);
    await putEntry({ id: `energy-${day}`, kind: "energy", day, data: { level: 4 } });
    await putEntry({ id: `journal|${day}`, kind: "journal", day, data: { text: "only mine" } });
    const got = await dayOf(day);
    expect(got).toEqual({ water: 5, stand: 3, weight: 82.1, waist: 91, mood: 4, sleep: 435, drinks: 1, energy: 4 });
  });
});

describe("a meal photo", () => {
  const day = "2026-12-23";
  it("replaces the one before it, and undo brings that one back", async () => {
    globalThis.createImageBitmap ??= (async () => {
      throw new Error("no canvas here");
    }) as unknown as typeof createImageBitmap;
    await db.photos.clear();
    await keepMeal(day, "lunch", new Blob(["a"]), false);
    const [first] = await db.photos.toArray();
    const undo = await keepMeal(day, "lunch", new Blob(["b"]), true);
    const now = await db.photos.toArray();
    expect(now).toHaveLength(1);
    expect(now[0]).toMatchObject({ kind: "meal", tag: "lunch", plate: "send" });
    await undo();
    expect((await db.photos.toArray()).map((p) => p.id)).toEqual([first.id]);
  });
});
