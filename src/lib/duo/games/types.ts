/** A game is its seed plus the moves in order. Both phones replay the same list, so they always agree. */
export type Side = 0 | 1;
export type MoveRow = { n: number; user_id: string | null; move: Record<string, unknown> };
export type Setup = { seed: number; first: string; players: [string, string] };
export const other = (s: Side): Side => (s === 0 ? 1 : 0);
/** Which side sent this move: 0 is whoever started. null when it came from the server. */
export const sideOf = (setup: Setup, user: string | null): Side | null =>
  user === null ? null : user === setup.first ? 0 : 1;
export const userOf = (setup: Setup, side: Side): string =>
  side === 0 ? setup.first : setup.players[0] === setup.first ? setup.players[1] : setup.players[0];

/** Small seeded random (mulberry32): the same deal on both phones. */
export function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function shuffled<T>(list: readonly T[], seed: number): T[] {
  const out = [...list];
  const r = seeded(seed);
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
