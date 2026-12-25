import { describe, expect, it } from "vitest";
import { CARD_ART } from "@/components/us/games/cards";
import { ASKS } from "../know";
import { asksFor, BANK, MORE } from "../knowBank";
import { PRIZES, prizeOf, raceOf, weekOf } from "../race";
import type { Game } from "../types";
import { BOX, LINES, lineOn, linesOf, playDots } from "./dots";
import { HEAPS, sealed, wordChoices } from "./drawWords";
import { PAIRS } from "./pairs";
import { PICTURES, picturesOf } from "./pictures";
import { THEMES, themeOf } from "./themes";
import { HEAVE, heavesOf, heaving, playTug, TUG_SECONDS } from "./tug";
import { shuffled, type MoveRow, type Setup } from "./types";
import { bare, blanksOf, DRAW_ROUNDS, lettersFor, playDraw } from "./words";

const setup: Setup = { seed: 42, first: "a", players: ["b", "a"] };
const rows = (list: [string | null, Record<string, unknown>][]): MoveRow[] => list.map(([user_id, move], n) => ({ n, user_id, move }));

describe("words to draw", () => {
  const all = HEAPS.flat();
  it("offers one from each heap, none twice in a game and none that was drawn", () => {
    const drawn = new Set<string>(), seen = [...Array(DRAW_ROUNDS)].flatMap((_, r) => { const c = wordChoices(setup, r, drawn); expect(c).toHaveLength(3); drawn.add(c[r % 3][0]); return c.map((w) => w[0]); });
    expect(new Set(seen).size).toBe(DRAW_ROUNDS * 3);
    const most = new Set(HEAPS[0].slice(10).map((x) => x[0]));
    for (let r = 0; r < 6; r++) expect(most.has(wordChoices(setup, r, most)[0][0])).toBe(false);
    expect(wordChoices(setup, 3, new Set(all.map((x) => x[0])))).toHaveLength(3);
  });
  it("fits what the server keeps, in formal spelling and without an article", () => {
    expect(new Set(all.map((x) => x[0])).size).toBe(all.length);
    expect(new Set(all.map((x) => x[1])).size).toBe(all.length);
    for (const x of all) { expect(sealed(x).length).toBeLessThanOrEqual(60); expect(sealed(x).startsWith(`${x[0]}|${x[1]}`)).toBe(true); expect(x[1]).toMatch(/^[\u0600-\u06ff ]+$/); expect(x[1]).not.toMatch(/^ال/); }
    expect(all.length).toBeGreaterThan(180);
  });
  it("says how long the word is, and a letter after two wrong guesses", () => {
    expect(blanksOf("wedding cake|كعكة الزفاف|كعكة العرس")).toEqual([[[7, 4], "we"], [[4, 6], "كع"]]);
    expect(blanksOf("ladder|سلّم")[1]).toEqual([[3], "سل"]);
    const p = [{ c: 0, w: 9, p: [1, 1] }], b = blanksOf("moon|قمر");
    expect(playDraw(setup, rows([["a", { round: 0, strokes: p, b }]])).blanks).toEqual([{ long: [4], start: "mo" }, { long: [3], start: "قم" }]);
    for (const bad of [undefined, 3, [[["x"], "a"], [[1], "a"]], [[[1], "a"]]]) expect(playDraw(setup, rows([["a", { round: 0, strokes: p, b: bad }]])).blanks).toBeNull();
    const w = { long: [4], start: "mo" };
    expect([0, 1, 2, 3, 4, 9].map((n) => lettersFor(w, n))).toEqual(["", "", "m", "m", "mo", "mo"]);
    expect(lettersFor({ long: [2], start: "يد" }, 9)).toBe("ي");
  });
});

it("a word is the same word with its article and in another spelling", () => {
  for (const [a, b] of [["البحر", "بحر"], ["أحمد", "احمد"], ["The moon", "moon"], ["كعكة الزفاف", "كعكه زفاف"], ["شَمس", "الشمس"]]) expect(bare(a)).toBe(bare(b));
  expect(bare("سيارة")).not.toBe(bare("طيارة"));
  expect(bare("a")).toBe("a");
});

it("same word begins with the same theme on both phones", () => {
  expect(themeOf(setup)).toBe(themeOf({ ...setup, players: ["a", "b"] }));
  expect(new Set(THEMES.map((x) => x[1])).size).toBe(THEMES.length);
});

describe("tug of war", () => {
  it("has two heaves a round that never meet or run past the end", () => {
    for (let r = 0; r < 60; r++) {
      const [a, b] = heavesOf(r * 31, r % 3);
      expect(a).toBeGreaterThanOrEqual(1.5);
      expect(b - a).toBeGreaterThan(HEAVE);
      expect(b + HEAVE).toBeLessThan(TUG_SECONDS);
      expect(heaving([a, b], a + 0.1) && heaving([a, b], b + 1.4) && !heaving([a, b], a - 0.1) && !heaving([a, b], a + HEAVE)).toBe(true);
    }
  });
  it("counts a heave only when both phones know it, so an older Life sees the same winner", () => {
    expect(playTug(setup, rows([["a", { round: 0, t: 60, x: 20 }], ["b", { round: 0, t: 70, x: 5 }]])).rounds[0]).toEqual({ taps: [80, 75], winner: 0 });
    expect(playTug(setup, rows([["a", { round: 0, t: 60, x: 20 }], ["b", { round: 0, t: 70 }]])).rounds[0]).toEqual({ taps: [60, 70], winner: 1 });
    expect(playTug(setup, rows([["a", { round: 0, t: 30, x: 9999 }], ["b", { round: 0, t: 70, x: 0 }]])).rounds[0].taps).toEqual([60, 70]);
  });
});

it("deals ten of thirty pictures, and a game already on keeps its own", () => {
  expect(CARD_ART).toHaveLength(PICTURES);
  const now = picturesOf(setup, "2026-12-26T00:00:00Z");
  expect(new Set(now).size).toBe(PAIRS);
  expect(now.every((x) => x >= 0 && x < PICTURES)).toBe(true);
  expect(picturesOf({ ...setup, players: ["a", "b"] }, "2026-12-26T00:00:00Z")).toEqual(now);
  expect(picturesOf(setup, "2026-12-24T22:03:40.786379+00:00")).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
});

it("asks everything in both heaps before a question comes again, and leaves the first rounds as they were", () => {
  const rounds = (BANK.length + MORE.length) / ASKS, asked = Array.from({ length: rounds }, (_, n) => asksFor("couple", n)).flat();
  expect(MORE.length % ASKS).toBe(0);
  expect(MORE.length).toBe(BANK.length);
  expect(new Set(asked.map((q) => q.en)).size).toBe(asked.length);
  for (const q of MORE) for (const i of [0, 1]) expect(new Set(q.is.map((x) => x[i])).size).toBe(4);
  expect(asksFor("couple", 0).every((q) => BANK.includes(q))).toBe(true);
});

describe("the week's race", () => {
  const g = (id: string, over_at: string, winner: string | null) => ({ id, over_at, winner }) as Game;
  it("begins on Saturday and counts only its own days", () => {
    expect(weekOf("2026-12-25")).toBe("2026-12-19"); // a Friday
    expect(weekOf("2026-12-26")).toBe("2026-12-26");
    const list = [g("1", "2026-12-18T12:00:00Z", "me"), g("2", "2026-12-19T12:00:00Z", "me"), g("3", "2026-12-25T12:00:00Z", "her"), g("4", "2026-12-25T13:00:00Z", null), g("5", "2026-12-26T12:00:00Z", "her")];
    expect(raceOf(list, "2026-12-19", "me")).toEqual({ mine: 1, theirs: 1 });
    expect(raceOf(list, "2026-12-19", "me", "2")).toEqual({ mine: 0, theirs: 1 });
  });
  it("has another prize every week until all have been", () => {
    const got = new Set(Array.from({ length: PRIZES.length }, (_, i) => prizeOf("couple", new Date(Date.parse("2026-12-19") + i * 604_800_000).toISOString().slice(0, 10))[0]));
    expect(got.size).toBeGreaterThanOrEqual(PRIZES.length - 2);
  });
});

describe("a quick board for dots and boxes", () => {
  const quick = Array.from({ length: LINES }, (_, l) => l).filter((l) => lineOn(l, 4));
  const played = (lines: number[], first: Record<string, unknown> = { q: 1 }) => {
    const moves: MoveRow[] = [];
    for (const l of lines) moves.push({ n: moves.length, user_id: playDots(setup, moves).turn === 0 ? "a" : "b", move: { l, ...(!moves.length && first) } });
    return playDots(setup, moves);
  };
  it("is the corner of the same board: 40 lines, 16 boxes, and it ends with them", () => {
    expect(quick).toHaveLength(40);
    const s = played(quick);
    expect([s.size, s.over, s.score[0] + s.score[1]]).toEqual([4, true, 16]);
    expect(s.boxes.filter((b, i) => b !== null && (i % BOX > 3 || i >= 4 * BOX))).toHaveLength(0);
    expect(played(quick.slice(0, 39)).over).toBe(false);
  });
  it("can end level", () => {
    const ends = Array.from({ length: 60 }, (_, k) => played(shuffled(quick, k)));
    expect(ends.every((x) => x.over && (x.winner === null) === (x.score[0] === 8))).toBe(true);
    expect(ends.some((x) => x.winner === null)).toBe(true);
  });
  it("opens up again when an older Life draws outside it, and never by a later line", () => {
    const out = linesOf(24)[3];
    expect(played([0, out]).size).toBe(5);
    expect(played([0, out]).lines[out]).toBe(1);
    expect(playDots(setup, rows([["a", { l: 0 }], ["b", { l: 1, q: 1 }]])).size).toBe(5);
  });
});
