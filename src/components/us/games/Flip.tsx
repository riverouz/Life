"use client";
import { playFlip } from "@/lib/duo/games/flip";
import type { MoveRow, Setup, Side } from "@/lib/duo/games/types";
import { vibrate } from "../../ui";
import type { Us } from "../useUs";

export function FlipBoard({ us, setup, moves, myTurn, play, over }: { us: Us; setup: Setup; moves: MoveRow[]; myTurn: boolean; play: (m: Record<string, unknown>) => void; over: boolean }) {
  const { s, lang, myRole, theirRole } = us;
  const ar = lang === "ar";
  const st = playFlip(setup, moves);
  const mySide: Side = setup.first === s.me ? 0 : 1;
  const roleColor = (side: Side) => (side === mySide ? (myRole === "bride" ? "#ffc531" : "#3f7bf6") : (theirRole === "bride" ? "#ffc531" : "#3f7bf6"));

  return (
    <div className="u-stack" style={{ alignItems: "center", width: "100%", gap: 10 }}>
      <div style={{ display: "flex", gap: 18, fontWeight: 800, fontSize: "1.1rem" }} className="u-num">
        <span style={{ color: roleColor(0) }}>● {st.score[0]}</span>
        <span style={{ color: roleColor(1) }}>● {st.score[1]}</span>
      </div>
      <div className="up-grid6 st-grid-paper">
        {st.cells.map((c, i) => {
          const can = myTurn && !over && st.legal.includes(i);
          return (
            <button key={i} type="button" data-paper={can || undefined} aria-label={`R${Math.floor(i / 6) + 1}C${(i % 6) + 1}`} disabled={!can} data-legal={can || undefined} data-last={st.last === i || undefined}
              onClick={() => { vibrate("tap"); play({ i }); }}>
              {c !== null ? <span key={c} className="up-disc st-flip-pop" style={{ background: roleColor(c) }} /> : can ? <span className="up-dot" /> : null}
            </button>
          );
        })}
      </div>
      {!over && <p className="u-quiet">{myTurn ? (ar ? `دورك! (${st.legal.length})` : `Your move (${st.legal.length})`) : (ar ? "دور الطرف الثاني" : "Partner's move")}</p>}
    </div>
  );
}
