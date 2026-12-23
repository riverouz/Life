import { other, sideOf, type MoveRow, type Setup, type Side } from "./types";

/**
 * Tug of war: ten seconds of tapping, best of three. Live when both are there, and it also
 * works apart: each round compares the two tap counts whenever the second one lands.
 */
export const TUG_SECONDS = 10;
export const TUG_WINS = 2;
/** Nobody taps faster than this, so a stuck finger or a script can't win. */
export const TUG_MAX = TUG_SECONDS * 16;
export type Tug = {
  round: number;
  /** Taps of the round being played, by side. */
  taps: [number | null, number | null];
  rounds: { taps: [number, number]; winner: Side | null }[];
  wins: [number, number];
  over: boolean;
  winner: Side | null;
};

export function playTug(setup: Setup, moves: MoveRow[]): Tug {
  const s: Tug = { round: 0, taps: [null, null], rounds: [], wins: [0, 0], over: false, winner: null };
  for (const m of moves) {
    const side = sideOf(setup, m.user_id);
    const t = m.move.t;
    if (s.over || side === null || m.move.round !== s.round || s.taps[side] !== null) continue;
    if (typeof t !== "number" || !Number.isInteger(t) || t < 0) continue;
    s.taps[side] = Math.min(t, TUG_MAX);
    const [a, b] = s.taps;
    if (a === null || b === null) continue;
    const winner: Side | null = a === b ? null : a > b ? 0 : 1;
    s.rounds.push({ taps: [a, b], winner });
    if (winner !== null) s.wins[winner]++;
    s.round++;
    s.taps = [null, null];
    if (winner !== null && s.wins[winner] >= TUG_WINS) {
      s.over = true;
      s.winner = winner;
    }
  }
  return s;
}

/** Rope position from -1 (all theirs) to 1 (all mine). Ten taps ahead is a full pull. */
export const rope = (mine: number, theirs: number): number => Math.max(-1, Math.min(1, (mine - theirs) / 12));
export { other };
