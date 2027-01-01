"use client";
import { useState } from "react";
import { HEART_SIZE, HEART_TILES, playHearts } from "@/lib/duo/games/hearts";
import type { MoveRow, Setup, Side } from "@/lib/duo/games/types";
import { vibrate } from "../../ui";
import type { Us } from "../useUs";

export function HeartsBoard({ us, setup, moves, myTurn, play, over }: { us: Us; setup: Setup; moves: MoveRow[]; myTurn: boolean; play: (m: Record<string, unknown>) => void; over: boolean }) {
  const { s, lang } = us;
  const ar = lang === "ar";
  const st = playHearts(setup, moves);
  const mySide: Side = setup.first === s.me ? 0 : 1;
  const foe: Side = mySide === 0 ? 1 : 0;
  const [picks, setPicks] = useState<number[]>([]);

  const randomize = () => {
    vibrate("confirm");
    const pool = Array.from({ length: HEART_SIZE * HEART_SIZE }, (_, i) => i);
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    setPicks(pool.slice(0, HEART_TILES));
  };

  if (st.phase === "place") {
    if (st.placed[mySide] !== null) return <p className="u-quiet" style={{ textAlign: "center", paddingBlock: 32 }}>{ar ? "خبّيت قلوبك — ننتظر الثاني" : "Hearts hidden — waiting for partner"}</p>;
    return (
      <div className="u-stack" style={{ alignItems: "center", width: "100%", gap: 10 }}>
        <p style={{ fontWeight: 700 }}>{ar ? `خبّي ${HEART_TILES} قلوب (${picks.length}/${HEART_TILES})` : `Hide ${HEART_TILES} hearts (${picks.length}/${HEART_TILES})`}</p>
        <div className="up-grid6 st-grid-paper">
          {Array.from({ length: HEART_SIZE * HEART_SIZE }, (_, i) => {
            const on = picks.includes(i);
            return <button key={i} type="button" data-paper aria-pressed={on} aria-label={`R${Math.floor(i / HEART_SIZE) + 1}C${(i % HEART_SIZE) + 1}`} data-on={on || undefined} onClick={() => { vibrate("tick"); setPicks((p) => (on ? p.filter((x) => x !== i) : p.length < HEART_TILES ? [...p, i] : p)); }}>{on ? <span className="st-flip-pop">❤️</span> : ""}</button>;
          })}
        </div>
        <div style={{ display: "flex", gap: 8, width: "100%" }}>
          {picks.length > 0 && <button type="button" data-paper className="u-btn u-btn-soft" onClick={() => { vibrate("off"); setPicks([]); }}>{ar ? "مسح" : "Clear"}</button>}
          <button type="button" data-paper className="u-btn u-btn-soft" onClick={randomize}>🎲 {ar ? "عشوائي" : "Randomize"}</button>
          <button type="button" data-paper className="u-btn u-grow" disabled={picks.length !== HEART_TILES} onClick={() => { vibrate("done"); play({ place: picks }); }}>{ar ? "إخفاء القلوب" : "Hide hearts"}</button>
        </div>
      </div>
    );
  }

  return (
    <div className="u-stack" style={{ alignItems: "center", width: "100%", gap: 10 }}>
      <p style={{ fontWeight: 700 }} className="u-num">
        {ar ? `لقيت ${st.hits[mySide].length}/${HEART_TILES} · عليك ${st.hits[foe].length}/${HEART_TILES}` : `Found ${st.hits[mySide].length}/${HEART_TILES} · Theirs ${st.hits[foe].length}/${HEART_TILES}`}
      </p>
      <div className="up-grid6 st-grid-paper">
        {Array.from({ length: HEART_SIZE * HEART_SIZE }, (_, i) => {
          const shot = st.shots[mySide].includes(i);
          const hit = st.hits[mySide].includes(i);
          return (
            <button key={i} type="button" data-paper aria-label={`R${Math.floor(i / HEART_SIZE) + 1}C${(i % HEART_SIZE) + 1}`} disabled={over || !myTurn || shot} data-hit={hit || undefined} data-miss={(shot && !hit) || undefined}
              onClick={() => { vibrate("tap"); play({ shot: i }); }}>
              {hit ? <span className="st-flip-pop">❤️</span> : shot ? "·" : ""}
            </button>
          );
        })}
      </div>
      {!over && <p className="u-quiet">{myTurn ? (ar ? "دورك! اختار مربع" : "Your turn — tap a tile") : (ar ? "دور الطرف الثاني" : "Partner's turn")}</p>}
    </div>
  );
}
