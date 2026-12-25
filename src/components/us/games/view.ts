import { playDots } from "@/lib/duo/games/dots";
import { playFour } from "@/lib/duo/games/four";
import { playPairs } from "@/lib/duo/games/pairs";
import { playTug } from "@/lib/duo/games/tug";
import { userOf, type MoveRow, type Setup } from "@/lib/duo/games/types";
import { DRAW_ROUNDS, playDraw, playMeld } from "@/lib/duo/games/words";
import type { State } from "@/lib/duo/store";
import type { Game, GameKind } from "@/lib/duo/types";

const KINDS: readonly string[] = ["draw", "four", "tug", "meld", "dots", "pairs", "know", "lines"] satisfies GameKind[];
export const isKind = (x: string | null | undefined): x is GameKind => !!x && KINDS.includes(x);

export function movesOf(s: State, g: Game): MoveRow[] {
  return s.moves.filter((m) => m.game_id === g.id).sort((a, b) => a.n - b.n);
}
export function setupOf(s: State, g: Game): Setup {
  const ids = s.members.map((m) => m.user_id);
  return { seed: g.seed, first: g.first, players: [ids[0] ?? "", ids[1] ?? ""] };
}

/** The seats whose move it is, as far as this phone can tell; null when it can't. The database uses it for its gentle words. */
export function waitsOf(s: State, g: Game): (0 | 1)[] | null {
  const moves = movesOf(s, g), me = s.members.find((m) => m.user_id === s.me)?.seat;
  if (me === undefined || g.over_at || g.kind === "know" || g.kind === "lines" || g.kind === "meld" || moves.length !== g.moves) return null;
  const them = me === 0 ? 1 : 0, v = gameView(s, g);
  if (v.over) return [];
  if (g.kind !== "tug") return [v.mine ? me : them];
  const { taps } = playTug(setupOf(s, g), moves), first = s.members.find((m) => m.user_id === g.first)?.seat;
  return ([0, 1] as const).filter((seat) => taps[seat === first ? 0 : 1] === null);
}

/** Whether a game waits for me, and whether its own rules say it's finished. */
export function gameView(s: State, g: Game): { mine: boolean; over: boolean; winner: string | null; together: boolean } {
  const setup = setupOf(s, g);
  const moves = movesOf(s, g);
  const side = (x: 0 | 1 | null) => (x === null ? null : userOf(setup, x));
  const done = { mine: false, over: true, together: false };
  switch (g.kind) {
    case "know": {
      const q = s.quizzes.find((x) => x.id === g.id);
      return g.over_at ? { ...done, winner: g.winner } : { mine: !q?.mine, over: false, winner: null, together: false };
    }
    case "lines":
      return g.over_at ? { ...done, winner: null } : { mine: !s.strips.find((x) => x.id === g.id)?.mine, over: false, winner: null, together: false };
    case "four": {
      const v = playFour(setup, moves);
      return v.winner !== null || v.full ? { ...done, winner: side(v.winner) } : { mine: side(v.turn) === s.me, over: false, winner: null, together: false };
    }
    case "dots": {
      const v = playDots(setup, moves);
      return v.over ? { ...done, winner: side(v.winner) } : { mine: side(v.turn) === s.me, over: false, winner: null, together: false };
    }
    case "pairs": {
      const v = playPairs(setup, moves);
      return v.over ? { ...done, winner: side(v.winner) } : { mine: side(v.turn) === s.me, over: false, winner: null, together: false };
    }
    case "tug": {
      const v = playTug(setup, moves);
      const i = setup.first === s.me ? 0 : 1;
      return v.over ? { ...done, winner: side(v.winner) } : { mine: v.taps[i] === null, over: false, winner: null, together: false };
    }
    case "draw": {
      const v = playDraw(setup, moves);
      if (v.over) return { ...done, winner: null, together: v.results.filter((r) => r.ok).length * 2 > DRAW_ROUNDS };
      const draws = side(v.drawer) === s.me;
      return { mine: draws ? !v.sent : v.sent, over: false, winner: null, together: false };
    }
    case "meld": {
      const v = playMeld(setup, moves);
      if (v.done) return { ...done, winner: null, together: true };
      return { mine: !s.seals.some((x) => x.game_id === g.id && x.round === v.round && x.user_id === s.me), over: false, winner: null, together: false };
    }
  }
}
