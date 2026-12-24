import { describe, expect, it } from "vitest";
import { BOX, linesOf, LINES, playDots } from "./dots";
import { playFour } from "./four";
import { PAIRS, playPairs } from "./pairs";
import { playTug, TUG_MAX } from "./tug";
import type { MoveRow, Setup } from "./types";
import { DRAW_ROUNDS, DRAW_WORDS, playDraw, playMeld, wordChoices } from "./words";

const setup: Setup = { seed: 42, first: "a", players: ["b", "a"] };
const rows = (list: [string | null, Record<string, unknown>][]): MoveRow[] => list.map(([user_id, move], n) => ({ n, user_id, move }));

describe("four in a row", () => {
  it("wins on a slant and stops there", () => {
    const cols = [0, 1, 1, 2, 2, 3, 2, 3, 3, 6, 3, 5];
    const s = playFour(setup, rows(cols.map((c, i) => [i % 2 ? "b" : "a", { c }])));
    expect(s.winner).toBe(0);
    expect(s.line).toHaveLength(4);
    expect(s.cells.filter((c) => c !== null)).toHaveLength(11);
  });
  it("ignores a move out of turn, off the board or in a full column", () => {
    const s = playFour(setup, rows([["b", { c: 0 }], ["a", { c: 9 }], ["a", { c: 1.5 }], ["a", { c: 0 }], ["b", { c: 0 }], ["a", { c: 0 }], ["b", { c: 0 }], ["a", { c: 0 }], ["b", { c: 0 }], ["a", { c: 0 }]]));
    expect(s.cells.filter((c) => c !== null)).toHaveLength(6);
    expect(s.turn).toBe(0);
  });
});

describe("dots and boxes", () => {
  it("gives another go for a closed box", () => {
    const [t, b, l, r] = linesOf(0);
    const s = playDots(setup, rows([["a", { l: t }], ["b", { l: b }], ["a", { l }], ["b", { l: r }]]));
    expect(s.boxes[0]).toBe(1);
    expect(s.turn).toBe(1);
  });
  it("always ends with a winner", () => {
    const moves: MoveRow[] = [];
    for (let l = 0; l < LINES; l++) moves.push({ n: l, user_id: playDots(setup, moves).turn === 0 ? "a" : "b", move: { l } });
    const s = playDots(setup, moves);
    expect(s.over).toBe(true);
    expect(s.score[0] + s.score[1]).toBe(BOX * BOX);
    expect(s.winner).not.toBeNull();
  });
});

describe("pairs", () => {
  it("deals the same cards on both phones and keeps the turn on a hit", () => {
    const deck = playPairs(setup, []).deck;
    expect(playPairs({ ...setup, players: ["a", "b"] }, []).deck).toEqual(deck);
    expect(deck.filter((d) => d === 0)).toHaveLength(2);
    const a = deck.indexOf(3);
    const b = deck.lastIndexOf(3);
    const s = playPairs(setup, rows([["a", { a, b }]]));
    expect(s.score).toEqual([1, 0]);
    expect(s.turn).toBe(0);
    expect(playPairs(setup, rows([["a", { a, b: a }]])).last).toBeNull();
  });
  it("can end level", () => {
    const deck = playPairs(setup, []).deck;
    const of = (k: number) => ({ a: deck.indexOf(k), b: deck.lastIndexOf(k) });
    const list: [string, Record<string, unknown>][] = [0, 1, 2, 3, 4].map((k) => ["a", of(k)]);
    list.push(["a", { a: of(5).a, b: of(6).a }]);
    for (let k = 5; k < PAIRS; k++) list.push(["b", of(k)]);
    const s = playPairs(setup, rows(list));
    expect(s.over).toBe(true);
    expect(s.winner).toBeNull();
  });
});

describe("draw and guess", () => {
  it("swaps the drawer after a found word or a give up", () => {
    const p = [{ c: 0, w: 8, p: [0, 0, 1000, 1000] }];
    const s = playDraw(setup, rows([
      ["b", { round: 0, strokes: p }], // not the drawer
      ["a", { round: 0, strokes: p }],
      ["b", { sys: "guess", round: 0, text: "car", ok: false }],
      ["b", { sys: "guess", round: 0, text: "palm", ok: true }],
    ]));
    expect(s.results).toEqual([{ ok: true, tries: 2, strokes: p }]);
    expect(s.drawer).toBe(1);
    expect(s.sent).toBe(false);
  });
  it("lets the one who drew call a guess close or far off, and nobody else", () => {
    const p = [{ c: 0, w: 8, p: [0, 0, 9, 9] }], start: [string, Record<string, unknown>][] = [["a", { round: 0, strokes: p }], ["b", { sys: "guess", round: 0, text: "car", ok: false }]];
    const hint = (...more: [string, Record<string, unknown>][]) => playDraw(setup, rows([...start, ...more])).guesses.map((g) => g.hint);
    expect(hint(["a", { round: 0, hint: "hot", of: 0 }])).toEqual(["hot"]);
    expect(hint(["a", { round: 0, hint: "hot", of: 0 }], ["a", { round: 0, hint: "cold", of: 0 }])).toEqual(["cold"]);
    expect(hint(["b", { round: 0, hint: "hot", of: 0 }], ["a", { round: 0, hint: "warm", of: 0 }], ["a", { round: 0, hint: "hot", of: 3 }], ["a", { round: 1, hint: "hot", of: 0 }])).toEqual([undefined]);
  });
  it("offers three different words a round without a repeat in one game", () => {
    const all = [...Array(DRAW_ROUNDS)].flatMap((_, r) => wordChoices(setup, r).map((w) => w[0]));
    expect(new Set(all).size).toBe(DRAW_ROUNDS * 3);
    expect(new Set(DRAW_WORDS.map((w) => w[1])).size).toBe(DRAW_WORDS.length);
  });
});

it("same word moves on until the words match", () => {
  expect(playMeld(setup, rows([[null, { sys: "open", round: 0, same: false }], [null, { sys: "open", round: 1, same: true }]]))).toEqual({ round: 1, done: true });
});

it("tug of war is best of three, replays a level round and caps the taps", () => {
  const s = playTug(setup, rows([
    ["a", { round: 0, t: 50 }], ["a", { round: 0, t: 90 }], ["b", { round: 0, t: 50 }],
    ["b", { round: 1, t: 9999 }], ["a", { round: 1, t: 60 }],
    ["a", { round: 2, t: 61 }], ["b", { round: 2, t: 62 }],
  ]));
  expect(s.rounds[0].winner).toBeNull();
  expect(s.rounds[1].taps).toEqual([60, TUG_MAX]);
  expect(s.over).toBe(true);
  expect(s.winner).toBe(1);
});
