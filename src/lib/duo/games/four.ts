import { other, sideOf, type MoveRow, type Setup, type Side } from "./types";

export const COLS = 7;
export const ROWS = 6;
export type Four = {
  /** Row 0 is the top. */
  cells: (Side | null)[];
  turn: Side;
  winner: Side | null;
  line: number[];
  full: boolean;
  last: number | null;
};

export function dropRow(cells: Four["cells"], col: number): number {
  for (let r = ROWS - 1; r >= 0; r--) if (cells[r * COLS + col] === null) return r;
  return -1;
}

export function fourLine(cells: Four["cells"], at: number): number[] {
  const side = cells[at];
  if (side === null) return [];
  const r0 = Math.floor(at / COLS);
  const c0 = at % COLS;
  for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [1, -1]]) {
    const line = [at];
    for (const way of [1, -1]) {
      let r = r0 + dr * way;
      let c = c0 + dc * way;
      while (r >= 0 && r < ROWS && c >= 0 && c < COLS && cells[r * COLS + c] === side) {
        line.push(r * COLS + c);
        r += dr * way;
        c += dc * way;
      }
    }
    if (line.length >= 4) return line.sort((a, b) => a - b);
  }
  return [];
}

export function playFour(setup: Setup, moves: MoveRow[]): Four {
  const s: Four = { cells: Array(COLS * ROWS).fill(null), turn: 0, winner: null, line: [], full: false, last: null };
  for (const m of moves) {
    const side = sideOf(setup, m.user_id);
    const col = m.move.c;
    if (s.winner !== null || s.full || side !== s.turn) continue;
    if (typeof col !== "number" || !Number.isInteger(col) || col < 0 || col >= COLS) continue;
    const row = dropRow(s.cells, col);
    if (row < 0) continue;
    const at = row * COLS + col;
    s.cells[at] = side;
    s.last = at;
    s.line = fourLine(s.cells, at);
    if (s.line.length) s.winner = side;
    s.full = s.cells.every((c) => c !== null);
    s.turn = other(side);
  }
  return s;
}
