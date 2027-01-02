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
  popOut: boolean;
};

export function dropRow(cells: Four["cells"], col: number): number {
  if (!Number.isInteger(col) || col < 0 || col >= COLS) return -1;
  for (let r = ROWS - 1; r >= 0; r--) if (cells[r * COLS + col] === null) return r;
  return -1;
}

export function fourLine(cells: Four["cells"], at: number): number[] {
  if (!Number.isInteger(at) || at < 0 || at >= COLS * ROWS) return [];
  const side = cells[at];
  if (side === null || side === undefined) return [];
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

function scanWinner(cells: Four["cells"], prefer: Side): { winner: Side | null; line: number[] } {
  let otherWin: { winner: Side; line: number[] } | null = null;
  for (let i = 0; i < cells.length; i++) {
    if (cells[i] === null) continue;
    const line = fourLine(cells, i);
    if (line.length) {
      if (cells[i] === prefer) return { winner: prefer, line };
      if (!otherWin) otherWin = { winner: cells[i]!, line };
    }
  }
  return otherWin ?? { winner: null, line: [] };
}

export function playFour(setup: Setup, moves: MoveRow[]): Four {
  const s: Four = { cells: Array(COLS * ROWS).fill(null), turn: 0, winner: null, line: [], full: false, last: null, popOut: false };
  for (let i = 0; i < moves.length; i++) {
    const m = moves[i];
    if (i === 0 && m.move.pop === 1) s.popOut = true;
    const side = sideOf(setup, m.user_id);
    if (s.winner !== null || s.full || side !== s.turn) continue;
    if (s.popOut && typeof m.move.popCol === "number") {
      const col = m.move.popCol;
      if (!Number.isInteger(col) || col < 0 || col >= COLS) continue;
      if (s.cells[(ROWS - 1) * COLS + col] !== side) continue;
      for (let r = ROWS - 1; r > 0; r--) s.cells[r * COLS + col] = s.cells[(r - 1) * COLS + col];
      s.cells[col] = null;
      s.last = (ROWS - 1) * COLS + col;
      const win = scanWinner(s.cells, side);
      s.winner = win.winner;
      s.line = win.line;
      s.full = s.cells.every((c) => c !== null);
      s.turn = other(side);
      continue;
    }
    const col = m.move.c;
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
