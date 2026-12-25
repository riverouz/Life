import type { Game, Member, Quiz } from "./types";

/**
 * Who knows who: six questions with a few answers each. Each says what's true for themselves and
 * what the other one will say. A point for every right guess, counted once both are in. The questions are in knowBank.ts
 * and come with the game, never with the rest of Life.
 */
export const ASKS = 6;
export type Said = { own: number[]; guess: number[] };
export const pack = (s: Said): string => `${s.own.join("")}|${s.guess.join("")}`;
export function unpack(body: string | null | undefined): Said | null {
  if (!body || !/^[0-3]{6}\|[0-3]{6}$/.test(body)) return null;
  const [own, guess] = body.split("|").map((x) => [...x].map(Number));
  return { own, guess };
}
/** Which of my guesses were right. */
export const rightOnes = (me: Said, them: Said): boolean[] => me.guess.map((g, i) => g === them.own[i]);
export const points = (me: Said, them: Said): number => rightOnes(me, them).filter(Boolean).length;

/** As a row among the other games, so the list, the score and the album need no special case. */
export function quizGames(list: readonly Quiz[], members: readonly Member[]): Game[] {
  const user = (seat: 0 | 1 | null) => members.find((m) => m.seat === seat)?.user_id ?? null;
  return list.map((q) => ({
    id: q.id, kind: "know", seed: q.n, first: user(q.by) ?? "", moves: Number(!!q.mine) + Number(q.theirs_in),
    over_at: q.done_at, winner: user(q.winner), created_at: q.created_at, moved_at: q.done_at ?? q.in_at ?? q.created_at,
  }));
}
