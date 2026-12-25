import type { Card, Post } from "../types";
import { PAIRS } from "./pairs";
import { shuffled, type MoveRow } from "./types";

/**
 * Pairs with photos the two picked. Whoever turns the first card deals: the ids of up to ten cards go out with that
 * move, and the rest of the ten are the usual drawings. An older Life doesn't look at them and plays the same
 * game with drawings alone.
 */
export const MOST = 60;
const ID = /^[0-9a-f-]{36}$/i;
const idsIn = (x: unknown): string[] => (Array.isArray(x) ? x.filter((v): v is string => typeof v === "string" && ID.test(v)).slice(0, PAIRS) : []);

/** The photos a game was dealt with, in the order of its pictures. */
export const photosOf = (moves: readonly Pick<MoveRow, "move">[]): string[] => idsIn(moves[0]?.move.p);
export function readIds(kept: string): string[] {
  try { return idsIn(JSON.parse(kept)); } catch { return []; }
}

/** What can be dealt: a photo that was taken back in the chat is a card no more, also before the server says so. */
export function cardsLeft(cards: readonly Card[], posts: readonly Post[]): Card[] {
  const gone = new Set(posts.filter((p) => p.gone_at).map((p) => p.id));
  return cards.filter((c) => !c.chat || !gone.has(c.id));
}

/** Ten for a new game: as many of hers as of his while there are enough, and first those that weren't in the last one. */
export function deal(cards: readonly Card[], seed: number, last: readonly string[]): string[] {
  const was = new Set(last), mixed = shuffled([...cards].sort((a, b) => a.id.localeCompare(b.id)), seed + 211);
  const inTurn = [...mixed.filter((c) => !was.has(c.id)), ...mixed.filter((c) => was.has(c.id))];
  const of = [inTurn.filter((c) => c.seat === 0), inTurn.filter((c) => c.seat === 1)], out: string[] = [];
  for (let k = seed % 2; out.length < Math.min(PAIRS, cards.length); k = 1 - k) {
    const next = of[k].shift() ?? of[1 - k].shift();
    if (next) out.push(next.id);
  }
  // So his and hers don't lie in the deck one after the other.
  return shuffled(out, seed + 307);
}
