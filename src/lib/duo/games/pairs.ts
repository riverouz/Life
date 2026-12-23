import { other, shuffled, sideOf, type MoveRow, type Setup, type Side } from "./types";

/** 20 cards, 10 pairs. A move turns two cards. A pair keeps the turn. */
export const PAIRS = 10;
export type Pairs = {
  /** Which picture each card carries. */
  deck: number[];
  taken: (Side | null)[];
  score: [number, number];
  turn: Side;
  over: boolean;
  winner: Side | null;
  /** The two cards turned last, for the other phone to watch. */
  last: { a: number; b: number; hit: boolean; side: Side; n: number } | null;
};

export function playPairs(setup: Setup, moves: MoveRow[]): Pairs {
  const deck = shuffled([...Array(PAIRS * 2)].map((_, i) => i % PAIRS), setup.seed);
  const s: Pairs = { deck, taken: Array(PAIRS * 2).fill(null), score: [0, 0], turn: 0, over: false, winner: null, last: null };
  for (const m of moves) {
    const side = sideOf(setup, m.user_id);
    const { a, b } = m.move as { a?: unknown; b?: unknown };
    if (s.over || side !== s.turn) continue;
    if (![a, b].every((x) => typeof x === "number" && Number.isInteger(x) && x >= 0 && x < PAIRS * 2 && s.taken[x] === null) || a === b) continue;
    const [x, y] = [a as number, b as number];
    const hit = deck[x] === deck[y];
    s.last = { a: x, b: y, hit, side, n: m.n };
    if (hit) {
      s.taken[x] = s.taken[y] = side;
      s.score[side]++;
    } else s.turn = other(side);
    if (s.score[0] + s.score[1] === PAIRS) {
      s.over = true;
      s.winner = s.score[0] === s.score[1] ? null : s.score[0] > s.score[1] ? 0 : 1;
    }
  }
  return s;
}
