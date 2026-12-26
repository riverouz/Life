import { sideOf, type MoveRow, type Setup, type Side } from "./types";
import type { DoodleStroke } from "../chatExtras";

export type CorpseState = {
  topBy: Side;
  top: DoodleStroke[] | null;
  seam: [number, number] | null; // two x coords on y=500 where bottom artist connects
  bottom: DoodleStroke[] | null;
  turn: Side;
  over: boolean;
  together: boolean;
};

export function playCorpse(setup: Setup, moves: MoveRow[]): CorpseState {
  const s: CorpseState = { topBy: 0, top: null, seam: null, bottom: null, turn: 0, over: false, together: false };
  for (const m of moves) {
    const side = sideOf(setup, m.user_id);
    if (s.over || side !== s.turn) continue;
    if (s.top === null && m.move.half === 0 && Array.isArray(m.move.strokes)) {
      s.top = m.move.strokes as DoodleStroke[];
      s.seam = Array.isArray(m.move.seam) && m.move.seam.length === 2 ? [Number(m.move.seam[0]), Number(m.move.seam[1])] : [120, 180];
      s.turn = 1;
    } else if (s.top !== null && s.bottom === null && m.move.half === 1 && Array.isArray(m.move.strokes)) {
      s.bottom = m.move.strokes as DoodleStroke[];
      s.over = true;
      s.together = true;
    }
  }
  return s;
}
