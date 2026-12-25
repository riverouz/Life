import { describe, expect, it } from "vitest";
import type { Card, Post } from "../types";
import { cardsLeft, deal, photosOf, readIds } from "./photoCards";
import { playPairs } from "./pairs";

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const card = (n: number, seat: 0 | 1, chat = true): Card => ({ id: id(n), seat, photo: `c/u/${n}.jpg`, chat, at: "" });

describe("pairs with their own photos", () => {
  it("deals as many of hers as of his, never the same twice, the same way for the same game", () => {
    const pack = [...Array(14)].map((_, i) => card(i, i < 9 ? 0 : 1));
    for (const seed of [1, 2, 99]) {
      const d = deal(pack, seed, []);
      expect(new Set(d).size).toBe(10);
      expect(d.filter((x) => pack.find((c) => c.id === x)!.seat === 1)).toHaveLength(5);
      expect(deal([...pack].reverse(), seed, [])).toEqual(d);
    }
    expect(deal(pack.slice(0, 3), 4, []).sort()).toEqual(pack.slice(0, 3).map((c) => c.id));
    expect(deal([], 4, [])).toEqual([]);
  });
  it("shows first what wasn't there last time", () => {
    const pack = [...Array(16)].map((_, i) => card(i, (i % 2) as 0 | 1)), first = deal(pack, 5, []), next = deal(pack, 6, first);
    expect(next.filter((x) => !first.includes(x))).toHaveLength(6);
  });
  it("a photo taken back in the chat is a card no more", () => {
    const gone = [{ id: id(1), gone_at: "x" }, { id: id(2), gone_at: "x" }] as Post[];
    expect(cardsLeft([card(1, 0), card(2, 0, false), card(3, 1)], gone).map((c) => c.id)).toEqual([id(2), id(3)]);
  });
  it("reads the deal from the first move only, and nothing strange", () => {
    expect(photosOf([{ move: { a: 1, b: 2, p: [id(1), 5, "x", id(2)] } }, { move: { a: 1, b: 2, p: [id(3)] } }])).toEqual([id(1), id(2)]);
    for (const m of [[], [{ move: { a: 1, b: 2 } }], [{ move: { p: "abc" } }]]) expect(photosOf(m)).toEqual([]);
    expect(photosOf([{ move: { p: [...Array(20)].map((_, i) => id(i)) } }])).toHaveLength(10);
    expect(readIds("not json")).toEqual([]);
  });
  it("makes no difference to the rules, which is all an older Life sees", () => {
    const setup = { seed: 7, first: "a", players: ["a", "b"] as [string, string] }, m = (p?: string[]) => [{ n: 0, user_id: "a", move: { a: 0, b: 1, ...(p && { p }) } }];
    expect(playPairs(setup, m([id(1)]))).toEqual(playPairs(setup, m()));
  });
});
