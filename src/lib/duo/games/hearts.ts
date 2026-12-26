import { other, sideOf, type MoveRow, type Setup, type Side } from "./types";

export const HEART_SIZE = 6;
export const HEART_TILES = 6; // sizes 3 + 2 + 1

export type HeartsState = {
  placed: [number[] | null, number[] | null];
  shots: [number[], number[]];
  hits: [number[], number[]];
  phase: "place" | "play" | "over";
  turn: Side;
  winner: Side | null;
};

export function playHearts(setup: Setup, moves: MoveRow[]): HeartsState {
  const s: HeartsState = {
    placed: [null, null],
    shots: [[], []],
    hits: [[], []],
    phase: "place",
    turn: 0,
    winner: null,
  };
  for (const m of moves) {
    if (s.phase === "over") break;
    const side = sideOf(setup, m.user_id);
    if (side === null) continue;
    if (s.phase === "place" && Array.isArray(m.move.place) && s.placed[side] === null) {
      const cells = [...new Set(m.move.place.filter((x): x is number => typeof x === "number" && Number.isInteger(x) && x >= 0 && x < HEART_SIZE * HEART_SIZE))];
      if (cells.length === HEART_TILES) {
        s.placed[side] = cells;
        if (s.placed[0] && s.placed[1]) s.phase = "play";
      }
      continue;
    }
    if (s.phase === "play" && side === s.turn && typeof m.move.shot === "number") {
      const cell = m.move.shot;
      if (!Number.isInteger(cell) || cell < 0 || cell >= HEART_SIZE * HEART_SIZE) continue;
      if (s.shots[side].includes(cell)) continue;
      s.shots[side].push(cell);
      const foe = other(side);
      const isHit = !!s.placed[foe]?.includes(cell);
      if (isHit) s.hits[side].push(cell);
      if (s.hits[side].length >= HEART_TILES) {
        s.phase = "over";
        s.winner = side;
      } else {
        s.turn = foe;
      }
    }
  }
  return s;
}
