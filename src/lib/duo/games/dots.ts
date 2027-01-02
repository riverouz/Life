import { other, sideOf, type MoveRow, type Setup, type Side } from "./types";

/**
 * 5 by 5 boxes. Lines are numbered: first the 30 flat ones row by row, then the 30 upright ones.
 * A quick game is the 4 by 4 corner of the same board, and the first line says so ("q"). An older Life knows nothing
 * of that: a line it draws outside the corner opens up the whole board again, on both phones.
 */
export const BOX = 5 as const;
export const FLAT = (BOX + 1) * BOX;
export const LINES = FLAT * 2;
export type Dots = {
  lines: (Side | null)[];
  boxes: (Side | null)[];
  score: [number, number];
  turn: Side;
  over: boolean;
  winner: Side | null;
  last: number | null;
  size: Size;
};
export type Size = 3 | 4 | 5;
/** Whether a line is on a board of that size. */
export const lineOn = (l: number, size: Size): boolean =>
  Number.isInteger(l) && l >= 0 && l < LINES && (l < FLAT ? l % BOX < size && Math.floor(l / BOX) <= size : (l - FLAT) % (BOX + 1) <= size && Math.floor((l - FLAT) / (BOX + 1)) < size);

export function linesOf(box: number): [number, number, number, number] {
  const r = Math.floor(box / BOX);
  const c = box % BOX;
  return [r * BOX + c, (r + 1) * BOX + c, FLAT + r * (BOX + 1) + c, FLAT + r * (BOX + 1) + c + 1];
}

export function playDots(setup: Setup, moves: MoveRow[]): Dots {
  const s: Dots = { lines: Array(LINES).fill(null), boxes: Array(BOX * BOX).fill(null), score: [0, 0], turn: 0, over: false, winner: null, last: null, size: BOX };
  for (const m of moves) {
    const side = sideOf(setup, m.user_id);
    const l = m.move.l;
    if (s.over || side !== s.turn) continue;
    if (typeof l !== "number" || !Number.isInteger(l) || l < 0 || l >= LINES || s.lines[l] !== null) continue;
    if (s.last === null && m.move.q === 1) s.size = 4;
    if (s.last === null && m.move.q === 2) s.size = 3;
    if (!lineOn(l, s.size)) s.size = BOX;
    s.lines[l] = side;
    s.last = l;
    let won = 0;
    for (let b = 0; b < BOX * BOX; b++) {
      if (s.boxes[b] === null && linesOf(b).every((x) => s.lines[x] !== null)) {
        s.boxes[b] = side;
        won++;
      }
    }
    s.score[side] += won;
    // Closing a box earns another go.
    if (!won) s.turn = other(side);
    if (s.score[0] + s.score[1] === s.size ** 2) {
      s.over = true;
      s.winner = s.score[0] === s.score[1] ? null : s.score[0] > s.score[1] ? 0 : 1; // 25 boxes are never level, 16 can be
    }
  }
  return s;
}
