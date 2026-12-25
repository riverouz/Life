import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import { autoFor, autoMet, normalizeAuto } from "./auto";
import { asleepBy, calmDays, calmMinutes, evening, nightAtId, nightAtOf, nightHours, NIGHT_KIND } from "./calm";
import { addDays, type Day } from "./dates";
import { db, type Entry } from "./db";
import { putEntry, removeEntry } from "./entries";
import { watchDays } from "./healthImport";
import { lastsUntil } from "./supply";
import { heavy, toggleWhy, whyId, whyOrder, whySides, WHY_KIND, whysOf, type Why } from "./why";

const D = "2026-12-20" as Day;
const why = (day: Day, tags: string[]) => ({ id: whyId(day), kind: WHY_KIND, day, data: { tags } }) as unknown as Entry;

describe("calm", () => {
  it("counts whole minutes, and nothing for a breath or two", () => expect([0, 29, 30, 60, 89, 100, 300].map(calmMinutes)).toEqual([0, 0, 1, 1, 1, 2, 5]));
  it("adds up a day, and leaves out what was taken back", () => {
    const rows = [{ day: D, data: { minutes: 1 } }, { day: D, data: { minutes: 3 } }, { day: D, data: { minutes: 9 }, deleted: 1 }, { day: D, data: {} }] as unknown as Entry[];
    expect([...calmDays(rows)]).toEqual([[D, 4]]);
  });
  it("ticks a habit", () => {
    const day = { water: 0, waterGoal: 8, workout: false, stand: 0, standGoal: 8 };
    expect([autoMet({ by: "calm", n: 2 }, { ...day, calm: 1 }), autoMet({ by: "calm", n: 2 }, { ...day, calm: 2 }), autoMet({ by: "meal" }, day), autoMet({ by: "meal" }, { ...day, meal: true })]).toEqual([false, true, false, true]);
    expect([autoFor("وجبة صحية"), autoFor("Breathing"), autoFor("Healthy mealtimes with mum")]).toEqual([{ by: "meal" }, { by: "calm", n: 1 }, undefined]);
    expect(normalizeAuto({ a: { by: "calm", n: 99 }, b: { by: "meal", n: 4 } })).toEqual({ a: { by: "calm", n: 30 }, b: { by: "meal" } });
  });
});

describe("a night", () => {
  it("says when to be asleep", () => expect([asleepBy("07:00", 7), asleepBy("07:00", 7.5), asleepBy("05:30", 8), asleepBy("10:00", 8)]).toEqual(["00:00", "23:30", "21:30", "02:00"]));
  it("is as long as from bed to getting up", () => expect([nightHours({ bed: evening(1410), wake: "07:00" }), nightHours({ bed: evening(75), wake: "07:15" })]).toEqual([7.5, 6]));
  it("reads only a night that can be", () => {
    const e = (data: object, deleted = 0) => ({ data, deleted }) as unknown as Entry;
    expect([nightAtOf(undefined), nightAtOf(e({ bed: "x", wake: "07:00" })), nightAtOf(e({ bed: 1410, wake: "7" })), nightAtOf(e({ bed: 1410, wake: "07:00" }, 1)), nightAtOf(e({ bed: 1900, wake: "07:00" }))]).toEqual([null, null, null, null, null]);
    expect(nightAtOf(e({ bed: 1410, wake: "07:00" }))).toEqual({ bed: 1410, wake: "07:00" });
  });
});

describe("in the phone's store", () => {
  beforeEach(async () => { await db.entries.clear(); await db.meta.clear(); await db.sleep.clear(); });
  it("a night told by hand stands before the watch's, and goes when taken back", async () => {
    await db.meta.put({ key: `health:day:${D}`, value: JSON.stringify({ steps: 5000, bed: 1300, wake: "05:00" }) });
    await db.sleep.put({ day: D, hours: 7.5, updatedAt: "", dirty: 0 });
    await putEntry({ id: nightAtId(D), kind: NIGHT_KIND, day: D, data: { bed: 1410, wake: "07:00" } });
    expect((await watchDays(addDays(D, -2))).get(D)).toMatchObject({ steps: 5000, bed: 1410, wake: "07:00" });
    await db.sleep.put({ day: D, hours: 6, updatedAt: "", dirty: 0 });
    expect((await watchDays(addDays(D, -2))).get(D)).toMatchObject({ bed: 1300 });
    await db.sleep.put({ day: D, hours: 7.5, updatedAt: "", dirty: 0 });
    await removeEntry(nightAtId(D));
    expect((await watchDays(addDays(D, -2))).get(D)).toMatchObject({ bed: 1300, wake: "05:00" });
  });
  it("a reason goes in, a second beside it, and out again", async () => {
    const now = async () => whysOf(await db.entries.get(whyId(D)));
    await toggleWhy(D, [], "work"); await toggleWhy(D, await now(), "sleep");
    expect(await now()).toEqual(["work", "sleep"]);
    await toggleWhy(D, await now(), "work"); await toggleWhy(D, await now(), "sleep");
    expect(await now()).toEqual([]);
  });
});

describe("what a mood was about", () => {
  const days = Array.from({ length: 6 }, (_, i) => addDays(D, i)), moods = new Map<Day, number>(days.map((d, i) => [d, [5, 4, 3, 2, 1, 5][i]]));
  it("tells the good days from the hard ones", () => {
    const rows = [why(days[0], ["family"]), why(days[1], ["family", "move"]), why(days[2], ["news"]), why(days[3], ["work"]), why(days[4], ["work", "sleep", "nonsense"])];
    expect(whySides(rows, moods, D, days[5])).toEqual({ good: [{ id: "family", n: 2 }, { id: "move", n: 1 }], hard: [{ id: "work", n: 2 }, { id: "sleep", n: 1 }], days: 5 });
    expect(whySides(rows.slice(0, 3), moods, D, days[5])).toBeNull();
  });
  it("offers what one uses first, and a minute of calm only on a heavy day", () => {
    expect(whyOrder([why(D, ["money"]), why(days[1], ["money", "food"])]).slice(0, 2)).toEqual<Why[]>(["money", "food"]);
    expect([heavy(1), heavy(2), heavy(3), heavy(null)]).toEqual([true, true, false, false]);
  });
});

it("says how long a tub lasts, counting only the days it is due", () => {
  const every = { frequency: "daily", days: "0123456", everyN: 1, startDay: "2026-01-01" } as never;
  expect(lastsUntil(3, every, undefined, D)).toBe("2026-12-22");
  expect(lastsUntil(3, every, new Set([D]), D)).toBe("2026-12-23");
  expect(lastsUntil(0, every, undefined, D)).toBeNull();
});
