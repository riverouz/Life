import { other, seeded, sideOf, type MoveRow, type Setup, type Side } from "./types";

/**
 * Tug of war: ten seconds of tapping, best of three. Live when both are there, and it also
 * works apart: each round compares the two tap counts whenever the second one lands.
 */
export const TUG_SECONDS = 10;
export const TUG_WINS = 2;
/** Nobody taps faster than this, so a stuck finger or a script can't win. */
export const TUG_MAX = TUG_SECONDS * 16;
/** Twice in a round comes a heave: a second and a half in which every tap pulls twice. At the same moments on both phones. */
export const HEAVE = 1.5;
const BONUS_MAX = 2 * HEAVE * 16;
export function heavesOf(seed: number, round: number): [number, number] {
  const safeSeed = Number.isFinite(seed) ? seed : 0;
  const safeRound = Number.isFinite(round) ? Math.trunc(round) : 0;
  const r = seeded(safeSeed + safeRound * 977);
  return [1.5 + r() * 2, 5.5 + r() * 2.5];
}
export const heaving = (heaves: readonly number[], at: number): boolean => Number.isFinite(at) && heaves.some((h) => at >= h && at < h + HEAVE);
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
  // What the heaves added. It counts only when both phones know about them.
  let extra: [number | null, number | null] = [null, null];
  const s: Tug = { round: 0, taps: [null, null], rounds: [], wins: [0, 0], over: false, winner: null };
  for (const m of moves) {
    const side = sideOf(setup, m.user_id);
    const t = m.move.t;
    if (s.over || side === null || m.move.round !== s.round || s.taps[side] !== null) continue;
    if (typeof t !== "number" || !Number.isInteger(t) || t < 0) continue;
    s.taps[side] = Math.min(t, TUG_MAX);
    const x = m.move.x;
    extra[side] = typeof x === "number" && Number.isInteger(x) && x >= 0 ? Math.min(x, s.taps[side]!, BONUS_MAX) : null;
    if (s.taps[0] === null || s.taps[1] === null) continue;
    const both = extra[0] !== null && extra[1] !== null;
    const a = s.taps[0] + (both ? extra[0]! : 0), b = s.taps[1] + (both ? extra[1]! : 0);
    const winner: Side | null = a === b ? null : a > b ? 0 : 1;
    s.rounds.push({ taps: [a, b], winner });
    if (winner !== null) s.wins[winner]++;
    s.round++;
    s.taps = [null, null];
    extra = [null, null];
    if (winner !== null && s.wins[winner] >= TUG_WINS) {
      s.over = true;
      s.winner = winner;
    }
  }
  return s;
}

/** Rope position from -1 (all theirs) to 1 (all mine). Ten taps ahead is a full pull. */
export const rope = (mine: number, theirs: number): number => {
  const diff = Number.isFinite(mine) && Number.isFinite(theirs) ? mine - theirs : 0;
  return Math.max(-1, Math.min(1, diff / 12));
};
export { other };
