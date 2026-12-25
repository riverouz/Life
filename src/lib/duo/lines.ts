import type { Game, Member, Strip } from "./types";

/**
 * "Say it for me": one story of four scenes. Each writes, alone, what the other one says in it; once both are in,
 * the story is read with everyone's lines. The stories themselves are in stories.ts and come with the game.
 */
export const SCENES = 4;
/** Their own words are this long at most, so a bubble never covers the two of them. */
export const LONGEST = 60;
/** What one of them is made to say: a ready line by its number, or words of my own. */
export type Line = { f: string; l: number } | { f: string; t: string };
export type Sheet = (Line | null)[];
export const isFull = (x: Sheet): x is Line[] => x.length === SCENES && x.every((l) => l !== null && ("l" in l || l.t.trim().length > 0));
/** Whose line comes first in a scene: they take turns, and both phones agree. */
export const firstSeat = (n: number, scene: number): 0 | 1 => ((n + scene) % 2 ? 1 : 0);

/** A half-written sheet, kept on this phone. Anything that doesn't read as one is no sheet. */
export function readSheet(kept: string): Sheet {
  const none: Sheet = Array(SCENES).fill(null);
  try {
    const x: unknown = JSON.parse(kept);
    if (!Array.isArray(x) || x.length !== SCENES) return none;
    return x.map((l): Line | null => (l && typeof l.f === "string" ? (Number.isInteger(l.l) && l.l >= 0 && l.l < 4 ? { f: l.f, l: l.l } : typeof l.t === "string" ? { f: l.f, t: l.t.slice(0, LONGEST) } : null) : null));
  } catch {
    return none;
  }
}

/** Both have said their part and I haven't read it yet. */
export const unread = (list: readonly Strip[], seen: (id: string) => boolean): Strip | undefined => list.find((x) => x.done_at && x.mine && x.theirs && !seen(x.id));

/** As a row among the other games, like "Who knows who". */
export function stripGames(list: readonly Strip[], members: readonly Member[]): Game[] {
  // One that waits for me stands before one that waits for them: there can be a story about the two and another one.
  return [...list].sort((a, b) => Number(!b.mine && !b.done_at) - Number(!a.mine && !a.done_at)).map((x) => ({
    id: x.id, kind: "lines", seed: x.n, first: members.find((m) => m.seat === x.by)?.user_id ?? "", moves: Number(!!x.mine) + Number(x.theirs_in),
    over_at: x.done_at, winner: null, created_at: x.created_at, moved_at: x.done_at ?? x.put_at ?? x.created_at,
  }));
}
