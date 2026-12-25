import { describe, expect, it } from "vitest";
import { addDays, type Day } from "./dates";
import type { Photo } from "./db";
import { dishArt, dishKey } from "./dishNames";
import { monthTale } from "./monthStory";
import { STAT_IDS, type StatId } from "./stats";
import { dishesOf, eaten, hoursOf, platesOf } from "./table";

const D = "2026-12-20" as Day;
const photo = (day: Day, tag: string, at: string, id = at) => ({ id, day, tag, at, kind: "meal" }) as unknown as Photo;
const none = { photos: [], names: [], told: new Set<string>(), skipped: new Set<string>() };
const at = (iso: string) => ({ day: iso.slice(0, 10) as Day, minute: Number(iso.slice(11, 13)) * 60 + Number(iso.slice(14, 16)) });

describe("the table", () => {
  it("keeps the last photo of a meal, in the order of the day", () => {
    const got = platesOf({ ...none, photos: [photo(D, "dinner", "2026-12-20T20:00"), photo(D, "lunch", "2026-12-20T13:00"), photo(D, "lunch", "2026-12-20T13:30")] }, D, D);
    expect(got.map((p) => [p.slot, p.photo?.at])).toEqual([["lunch", "2026-12-20T13:30"], ["dinner", "2026-12-20T20:00"]]);
  });
  it("shows a skipped meal only when nothing else is known about it", () => {
    const got = platesOf({ ...none, told: new Set([`${D}|lunch`]), skipped: new Set([`${D}|lunch`, `${D}|breakfast`]) }, D, D);
    expect(got.map((p) => [p.slot, p.skipped])).toEqual([["breakfast", true], ["lunch", false]]);
    expect(eaten(got)).toHaveLength(1);
  });
  it("leaves photos that aren't meals and days outside alone", () => {
    expect(platesOf({ ...none, photos: [{ ...photo(D, "front", "x"), kind: "body" } as Photo], told: new Set([`${addDays(D, 1)}|lunch`]) }, D, D)).toEqual([]);
  });
  it("counts one dish under its different spellings", () => {
    const names = [["كباب", 0], ["كباب ", 1], ["Pizza", 2], ["pizza", 3], ["pizza", 4]].map(([name, i]) => ({ day: addDays(D, i as number), slot: "lunch" as const, name: name as string }));
    const got = dishesOf(platesOf({ ...none, names }, D, addDays(D, 5)));
    expect(got.map((d) => [d.key, d.n, d.last])).toEqual([[dishKey("pizza"), 3, addDays(D, 4)], [dishKey("كباب"), 2, addDays(D, 1)]]);
    expect(dishArt("pizza")).toBeTruthy();
  });
  it("knows when a meal usually is after three photos, and takes no photo from another day for it", () => {
    const next = (d: Day) => addDays(d, 1), days = [0, 1, 2, 3].map((i) => addDays(D, i));
    const two = platesOf({ ...none, photos: days.slice(0, 2).map((d) => photo(d, "dinner", `${d}T21:00`)) }, D, days[3]);
    expect(hoursOf(two, at, next)).toEqual([]);
    const four = platesOf({ ...none, photos: [photo(days[0], "dinner", `${days[0]}T21:00`), photo(days[1], "dinner", `${days[2]}T00:30`), photo(days[2], "dinner", `${days[2]}T22:00`), photo(days[3], "dinner", `${addDays(D, 4)}T11:00`)] }, D, days[3]);
    expect(hoursOf(four, at, next)).toEqual([{ slot: "dinner", usual: 1320, all: [1260, 1320, 1470] }]);
  });
  it("gives the month's story a page for food once there is enough of it", () => {
    const series = Object.fromEntries(STAT_IDS.map((id) => [id, new Map(id === "sleep" || id === "steps" ? Array.from({ length: 31 }, (_, i) => [addDays("2026-12-01", i), 7] as const) : [])])) as unknown as Record<StatId, Map<Day, number>>;
    const tale = (n: number) => monthTale({ km: new Map(), away: () => false, start: "2026-12-01", today: "2027-01-02", habits: [], done: new Map(), series, plates: platesOf({ ...none, photos: Array.from({ length: n }, (_, i) => photo(addDays("2026-12-01", i), "lunch", `${addDays("2026-12-01", i)}T13:00`)) }, "2026-12-01", "2026-12-31") })!;
    expect(tale(2).pages).not.toContain("food");
    expect(tale(12).pages).toContain("food");
    expect(tale(12).food.days).toBe(12);
  });
});
