import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import { ensureSeed, addStand, logWaist } from "./actions";
import { db } from "./db";
import { putEntry, removeEntry } from "./entries";
import { byUse, keptOpen, OFTEN, REST, spans, usedLately, type Used } from "./logUse";
import { addDays } from "./dates";

const day = "2026-12-23";
const none = Object.fromEntries(REST.map((r) => [r, 0])) as Used;

describe("the foot of the log", () => {
  beforeEach(async () => {
    await db.delete();
    await db.open();
    await ensureSeed(day);
  });
  it("counts days, not taps, and forgets what's older than four weeks", async () => {
    await putEntry({ kind: "journal", day, data: { text: "a" } });
    await putEntry({ kind: "journal", day, data: { text: "b" } });
    await putEntry({ kind: "journal", day: addDays(day, -40), data: { text: "c" } });
    const gone = await putEntry({ kind: "craving", day, data: {} });
    await removeEntry(gone.id);
    await putEntry({ kind: "drink", day, data: { type: "tea" } });
    await addStand(day, 1);
    await logWaist(addDays(day, -7), 92);
    const used = await usedLately(day);
    expect(used).toMatchObject({ journal: 1, craving: 0, drinks2: 0, stand: 1, waist: 1, feast: 0 });
  });
  it("puts what's used most first and leaves the rest in their usual order", () => {
    expect(byUse(REST, none)).toEqual(REST);
    expect(byUse(REST, { ...none, journal: 9, feast: 2 }).slice(0, 3)).toEqual(["journal", "feast", "waist"]);
  });
  it("keeps plus and minus open only for a number that's noted most days", () => {
    expect(keptOpen("stand", { ...none, stand: OFTEN })).toBe(true);
    expect(keptOpen("waist", { ...none, waist: 4 })).toBe(false);
    expect(keptOpen("journal", { ...none, journal: 28 })).toBe(false);
  });
  it("never leaves a hole beside a tile", () => {
    expect(spans([false, false])).toEqual(["tile", "tile"]);
    expect(spans([true, false])).toEqual(["wide", "wide"]);
    expect(spans([true, true, false])).toEqual(["mini", "mini", "wide"]);
    expect(spans([true, true, true])).toEqual(["mini", "mini", "wide"]);
    expect(spans([])).toEqual([]);
  });
});
