import { describe, expect, it } from "vitest";
import { addDays, dayRange } from "../dates";
import { albumDays, bestDays, drawingsFrom } from "./album";
import { flowerAt, gardenOf as garden, hillAt, lookOf, recapWeek, spotFor, spots } from "./garden";
import type { Part, Reveal } from "./types";

const gardenOf = (days: readonly string[], wedding: string | null) => garden(days.map((day) => ({ day })), wedding);

describe("the garden", () => {
  const first = "2026-12-24", wedding = "2027-04-01";
  it("has a spot for every day up to the wedding, on the grass or on the arch", () => {
    const all = spots(99);
    expect(all).toHaveLength(99);
    for (const s of all) {
      expect(s.x).toBeGreaterThan(0);
      expect(s.x).toBeLessThan(390);
      if (!s.arch) expect(s.y).toBeGreaterThan(hillAt(s.x));
      expect(s.y).toBeLessThan(410);
      // Never where the two of them stand.
      if (!s.arch) expect((s.x > 84 && s.x < 180) || (s.x > 210 && s.x < 306)).toBe(false);
    }
    expect(all.at(-1)).toMatchObject({ x: 195, arch: true });
  });
  it("is the same on both phones, and a flower stays where it grew", () => {
    const some = [first, addDays(first, 3), addDays(first, 9)];
    const before = gardenOf(some, wedding);
    const after = gardenOf([...some, addDays(first, 20)].reverse(), wedding);
    expect(after.slice(0, 3)).toEqual(before);
  });
  it("reaches the arch by the wedding, however many days were missed", () => {
    const few = gardenOf([first, addDays(wedding, -1), wedding], wedding);
    expect(few.map((f) => f.arch)).toEqual([false, true, true]);
  });
  it("gives each day one flower, and plants the meadow anew after the wedding", () => {
    expect(gardenOf(dayRange(first, wedding), wedding)).toHaveLength(99);
    const later = gardenOf(dayRange(first, addDays(wedding, 5)), wedding);
    expect(later).toHaveLength(99);
    expect(later.filter((f) => f.arch)).toEqual(gardenOf(dayRange(first, wedding), wedding).filter((f) => f.arch));
    expect(later.filter((f) => f.day > wedding).map((f) => f.day)).toEqual(dayRange(addDays(wedding, 1), addDays(wedding, 5)));
    // Years on it's still full, and today's flower always has its place.
    const old = dayRange(first, addDays(wedding, 800));
    expect(gardenOf(old, wedding)).toHaveLength(99);
    expect(gardenOf(old, wedding).some((f) => f.day === addDays(wedding, 800))).toBe(true);
    expect(gardenOf([], wedding)).toEqual([]);
    expect(gardenOf([first], null)).toHaveLength(1);
    expect(spotFor(first, [], wedding)).toEqual(expect.objectContaining({ arch: false }));
  });
  it("holds a short and a very long wait", () => {
    expect(gardenOf([first, addDays(first, 1)], addDays(first, 1))).toHaveLength(2);
    expect(spots(900)).toHaveLength(200);
  });
});

describe("a flower's kind", () => {
  it("shows what the day held, and an ordinary day keeps the flower it has always had", () => {
    expect(lookOf("2026-12-30", "kebab").kind).toBe("kebab");
    expect(lookOf("2026-12-30", "plain")).toEqual(lookOf("2026-12-30"));
    expect(lookOf("2026-12-30", "something newer")).toEqual(lookOf("2026-12-30"));
  });
  it("is found by a tap on its head, and nothing is found between them", () => {
    const list = garden([{ day: "2026-12-24" }, { day: "2027-01-20", kind: "game" }], "2027-04-01");
    for (const f of list) expect(flowerAt(list, f.x + 3, f.y - 14)?.day).toBe(f.day);
    expect(flowerAt(list, 195, 60)).toBeNull();
  });
});

describe("the week for two", () => {
  it("is told on Friday and Saturday, from Saturday to Friday", () => {
    expect(recapWeek("2026-12-24")).toBeNull();
    const friday = recapWeek("2026-12-25")!;
    expect([friday[0], friday[6]]).toEqual(["2026-12-19", "2026-12-25"]);
    expect(recapWeek("2026-12-26")).toEqual(friday);
    expect(recapWeek("2026-12-27")).toBeNull();
  });
});

describe("the album", () => {
  const r = (id: string, p: Partial<Reveal>): Reveal => ({ id, kind: "meal", day: "2026-12-23", slot: "lunch", done: ["a", "b"], opened_at: "x", created_at: "", ...p });
  const part = (reveal_id: string, user_id: string, p: Partial<Part>): Part => ({ reveal_id, user_id, photo: null, body: null, at: "", ...p });
  it("never holds something that is still sealed", () => {
    const days = albumDays([r("1", { opened_at: null, done: ["a"] })], [part("1", "a", { photo: "mine.jpg" })], [], "Asia/Baghdad");
    expect(days).toEqual([]);
  });
  it("puts a day together in the order it was eaten, newest day first", () => {
    const days = albumDays(
      [r("1", { slot: "dinner" }), r("2", { slot: "breakfast" }), r("3", { kind: "question", slot: "q" }), r("4", { day: "2026-12-24" })],
      ["1", "2", "4"].flatMap((id) => [part(id, "a", { photo: "a" }), part(id, "b", { photo: "b" })]).concat(part("3", "a", { body: "1" }), part("3", "b", { body: "0" })),
      // Half past midnight in Baghdad belongs to the 24th there.
      [{ id: "g|0", at: "2026-12-23T21:30:00Z", by: "a", word: "cat|قطة", strokes: [] }], "Asia/Baghdad",
    );
    expect(days.map((d) => d.day)).toEqual(["2026-12-24", "2026-12-23"]);
    expect(days[1].meals.map((m) => m.slot)).toEqual(["breakfast", "dinner"]);
    expect(days[1].answer?.parts).toHaveLength(2);
    expect(days[0].drawings).toHaveLength(1);
  });
  it("takes a drawing only when its word is out and its drawer had the word", () => {
    const strokes = [{ c: 0, w: 22, p: [1, 1] }];
    const ink = [
      { game_id: "g", user_id: "a", at: "1", round: 0, strokes },
      { game_id: "g", user_id: "b", at: "2", round: 0, strokes },
      { game_id: "g", user_id: "b", at: "3", round: 1, strokes },
    ];
    const seals = [{ game_id: "g", round: 0, user_id: "a", body: "cat|قطة" }];
    expect(drawingsFrom(ink, seals).map((d) => [d.id, d.by])).toEqual([["g|0", "a"]]);
  });
  it("holds lines and chat photos under their own day, and keeps the best days on top", () => {
    const chat = [{ id: "p", at: "2026-12-24T21:30:00Z", by: "a", path: "p.jpg" }];
    const marks = [
      { day: "2026-12-23", seat: 0 as const, line: "x", heart: true }, { day: "2026-12-23", seat: 1 as const, line: null, heart: true },
      { day: "2026-12-26", seat: 1 as const, line: null, heart: true }, { day: "2026-12-27", seat: 1 as const, line: "y", heart: false },
    ];
    const days = albumDays([], [], [], "Asia/Baghdad", { chat, marks });
    expect(days.map((d) => d.day)).toEqual(["2026-12-27", "2026-12-26", "2026-12-25", "2026-12-23"]);
    expect(days[2].photos).toHaveLength(1); // half past midnight in Baghdad
    expect(bestDays(days).map((d) => [d.day, d.hearts])).toEqual([["2026-12-23", 2], ["2026-12-26", 1]]);
  });
});
