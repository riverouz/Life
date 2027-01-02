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

const isDoodleStroke = (x: unknown): x is DoodleStroke => {
  if (!x || typeof x !== "object") return false;
  const s = x as Record<string, unknown>;
  if (typeof s.c !== "string") return false;
  if (s.w !== undefined && (typeof s.w !== "number" || !Number.isFinite(s.w) || s.w <= 0)) return false;
  return Array.isArray(s.pts) && s.pts.length >= 2 && s.pts.every((pt) => Array.isArray(pt) && pt.length === 2 && typeof pt[0] === "number" && Number.isFinite(pt[0]) && typeof pt[1] === "number" && Number.isFinite(pt[1]));
};

const safeSeam = (raw: unknown): [number, number] => {
  if (Array.isArray(raw) && raw.length === 2) {
    const a = Number(raw[0]), b = Number(raw[1]);
    if (Number.isFinite(a) && Number.isFinite(b)) {
      return [Math.max(0, Math.min(300, a)), Math.max(0, Math.min(300, b))];
    }
  }
  return [120, 180];
};

export function playCorpse(setup: Setup, moves: MoveRow[]): CorpseState {
  const s: CorpseState = { topBy: 0, top: null, seam: null, bottom: null, turn: 0, over: false, together: false };
  for (const m of moves) {
    const side = sideOf(setup, m.user_id);
    if (s.over || side !== s.turn) continue;
    if (s.top === null && m.move.half === 0 && Array.isArray(m.move.strokes)) {
      s.top = m.move.strokes.filter(isDoodleStroke);
      s.seam = safeSeam(m.move.seam);
      s.turn = 1;
    } else if (s.top !== null && s.bottom === null && m.move.half === 1 && Array.isArray(m.move.strokes)) {
      s.bottom = m.move.strokes.filter(isDoodleStroke);
      s.over = true;
      s.together = true;
    }
  }
  return s;
}
