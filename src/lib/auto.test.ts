import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import { addHabit, addWater, ensureSeed, setSleep, toggleHabit } from "./actions";
import { autoFor, autoMet, normalizeAuto, type AutoFacts } from "./auto";
import { settleAuto } from "./autoRun";
import { addDays } from "./dates";
import { db, logKey } from "./db";
import { updatePrefs } from "./entries";

const T = "2026-12-24", Y = addDays(T, -1);
const none: AutoFacts = { water: 0, waterGoal: 8, workout: false, stand: 0, standGoal: 8 };

it("reads only what makes sense from storage", () => {
  expect(normalizeAuto({ a: { by: "steps", n: 9000 }, b: { by: "steps", n: 5 }, c: { by: "magic" }, d: null, e: { by: "water", n: 3 }, f: { by: "sleep" } })).toEqual({ a: { by: "steps", n: 9000 }, b: { by: "steps", n: 1000 }, e: { by: "water" }, f: { by: "sleep", n: 7 } });
  expect(normalizeAuto([1])).toEqual({});
});
it("knows when each is reached", () => {
  expect(autoMet({ by: "steps", n: 8000 }, { ...none, steps: 7999 })).toBe(false);
  expect(autoMet({ by: "steps", n: 8000 }, { ...none, steps: 8000 })).toBe(true);
  expect(autoMet({ by: "water" }, { ...none, water: 8 })).toBe(true);
  expect(autoMet({ by: "sleep", n: 7 }, { ...none, sleep: 7.25 })).toBe(true);
  expect(autoMet({ by: "sleep", n: 7 }, none)).toBe(false);
  expect(autoMet({ by: "workout" }, { ...none, workout: true })).toBe(true);
});
it("guesses from a ready-made name", () => {
  expect(autoFor("8,000 steps")).toEqual({ by: "steps", n: 8000 });
  expect(autoFor("Gym")).toEqual({ by: "workout" });
  expect(autoFor("Read 10 pages")).toBeUndefined();
});

describe("settleAuto", () => {
  let id: string;
  const done = async (day = T) => (await db.habitLogs.get(logKey(id, day)))?.done;
  beforeEach(async () => {
    await Promise.all(db.tables.map((t) => t.clear()));
    await ensureSeed("2026-12-01");
    id = (await addHabit({ name: "Water", emoji: "💧", kind: "habit" }, "2026-12-01")).id;
    await updatePrefs({ auto: { [id]: { by: "water" } } });
  });
  it("ticks once the goal is there, and takes its own tick back when the number falls", async () => {
    await addWater(T, 7);
    expect(await settleAuto(T)).toEqual([]);
    expect(await done()).toBeUndefined();
    await addWater(T, 1);
    expect((await settleAuto(T)).map((h) => h.id)).toEqual([id]);
    expect(await done()).toBe(true);
    await addWater(T, -1);
    await settleAuto(T);
    expect(await done()).toBe(false);
    await addWater(T, 1);
    await settleAuto(T);
    expect(await done()).toBe(true);
    expect(await settleAuto(T)).toEqual([]);
  });
  it("a hand always wins, both ways", async () => {
    await addWater(T, 8);
    await settleAuto(T);
    await toggleHabit(id, T); // off by hand
    await settleAuto(T);
    expect(await done()).toBe(false);
    await toggleHabit(id, Y); // on by hand, with no water that day
    await settleAuto(T);
    expect(await done(Y)).toBe(true);
  });
  it("settles yesterday too, because a watch tells late, but never before the habit began", async () => {
    const late = (await addHabit({ name: "Sleep", emoji: "🌙", kind: "habit" }, T)).id;
    await updatePrefs({ auto: { [id]: { by: "water" }, [late]: { by: "sleep", n: 7 } } });
    await addWater(Y, 9);
    await setSleep(Y, 8);
    await setSleep(T, 8);
    expect((await settleAuto(T)).map((h) => h.id)).toEqual([late]);
    expect(await done(Y)).toBe(true);
    expect(await db.habitLogs.get(logKey(late, Y))).toBeUndefined();
  });
});
