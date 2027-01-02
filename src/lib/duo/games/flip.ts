import { other, sideOf, type MoveRow, type Setup, type Side } from "./types";

export const FLIP_SIZE = 6;
const DIRS = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]] as const;

export type FlipState = {
  cells: (Side | null)[];
  turn: Side;
  score: [number, number];
  legal: number[];
  over: boolean;
  winner: Side | null;
  last: number | null;
};

export function flipsFor(cells: (Side | null)[], at: number, side: Side): number[] {
  const max = FLIP_SIZE * FLIP_SIZE;
  if (!Number.isInteger(at) || at < 0 || at >= max || cells.length < max || cells[at] !== null) return [];
  const r0 = Math.floor(at / FLIP_SIZE), c0 = at % FLIP_SIZE;
  const foe = other(side);
  const flipped: number[] = [];
  for (const [dr, dc] of DIRS) {
    const line: number[] = [];
    let r = r0 + dr, c = c0 + dc;
    while (r >= 0 && r < FLIP_SIZE && c >= 0 && c < FLIP_SIZE && cells[r * FLIP_SIZE + c] === foe) {
      line.push(r * FLIP_SIZE + c);
      r += dr; c += dc;
    }
    if (line.length && r >= 0 && r < FLIP_SIZE && c >= 0 && c < FLIP_SIZE && cells[r * FLIP_SIZE + c] === side) {
      flipped.push(...line);
    }
  }
  return flipped;
}

export function legalFlips(cells: (Side | null)[], side: Side): number[] {
  const out: number[] = [];
  const limit = Math.min(cells.length, FLIP_SIZE * FLIP_SIZE);
  for (let i = 0; i < limit; i++) if (flipsFor(cells, i, side).length) out.push(i);
  return out;
}

export function playFlip(setup: Setup, moves: MoveRow[]): FlipState {
  const cells: (Side | null)[] = Array(FLIP_SIZE * FLIP_SIZE).fill(null);
  // Center 4 discs
  cells[2 * FLIP_SIZE + 2] = 0;
  cells[2 * FLIP_SIZE + 3] = 1;
  cells[3 * FLIP_SIZE + 2] = 1;
  cells[3 * FLIP_SIZE + 3] = 0;
  let turn: Side = 0;
  let last: number | null = null;
  let over = false;

  for (const m of moves) {
    if (over) break;
    const side = sideOf(setup, m.user_id);
    const at = m.move.i;
    if (side !== turn || typeof at !== "number" || !Number.isInteger(at) || at < 0 || at >= cells.length) continue;
    const flipped = flipsFor(cells, at, side);
    if (!flipped.length) continue;
    cells[at] = side;
    for (const f of flipped) cells[f] = side;
    last = at;
    const next = other(side);
    if (legalFlips(cells, next).length) turn = next;
    else if (legalFlips(cells, side).length) turn = side;
    else over = true;
  }

  const score: [number, number] = [0, 0];
  for (const c of cells) if (c !== null) score[c]++;
  const legal = over ? [] : legalFlips(cells, turn);
  if (!over && !legal.length) over = true;
  const winner = !over ? null : score[0] === score[1] ? null : score[0] > score[1] ? 0 : 1;
  return { cells, turn, score, legal, over, winner, last };
}
