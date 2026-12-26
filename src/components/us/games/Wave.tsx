"use client";
import { useState } from "react";
import { playWave, WAVE_ROUNDS, WAVE_WIN } from "@/lib/duo/games/wave";
import type { MoveRow, Setup, Side } from "@/lib/duo/games/types";
import { vibrate } from "../../ui";
import type { Us } from "../useUs";

export function WaveBoard({ us, setup, moves, myTurn, play, over }: { us: Us; setup: Setup; moves: MoveRow[]; myTurn: boolean; play: (m: Record<string, unknown>) => void; over: boolean }) {
  const { s, lang } = us;
  const ar = lang === "ar";
  const st = playWave(setup, moves);
  const mySide: Side = setup.first === s.me ? 0 : 1;
  const r = st.rounds[st.current];
  const iGive = r.clueGiver === mySide;
  const [clue, setClue] = useState("");
  const [dial, setDial] = useState(50);

  const angle = (v: number) => -90 + (v / 100) * 180;
  const showTarget = over || iGive || r.guess !== null;

  return (
    <div className="u-stack" style={{ gap: 14, width: "100%", alignItems: "center" }}>
      <p className="u-quiet" style={{ fontWeight: 700 }}>
        {ar ? `الجولة ${st.current + 1} / ${WAVE_ROUNDS} · النقاط ${st.total} / ${WAVE_WIN}` : `Round ${st.current + 1} / ${WAVE_ROUNDS} · Score ${st.total} / ${WAVE_WIN}`}
      </p>
      <div style={{ display: "flex", justifyContent: "space-between", width: "100%", fontWeight: 800 }}>
        <span>{r.pair[lang][0]}</span>
        <span>{r.pair[lang][1]}</span>
      </div>
      <svg viewBox="0 0 260 145" style={{ width: "100%", maxWidth: 300 }} aria-label="Spectrum dial">
        <path d="M20 130A110 110 0 0 1 240 130" fill="none" stroke="var(--g-hole, #dce4f5)" strokeWidth={24} strokeLinecap="round" />
        {showTarget && (
          <g transform={`rotate(${angle(r.target)} 130 130)`}>
            <line x1={130} y1={130} x2={130} y2={22} stroke="#35b679" strokeWidth={16} strokeLinecap="round" opacity={0.35} />
            <line x1={130} y1={130} x2={130} y2={22} stroke="#ffc531" strokeWidth={7} strokeLinecap="round" />
          </g>
        )}
        <g transform={`rotate(${angle(r.guess ?? dial)} 130 130)`}>
          <line x1={130} y1={130} x2={130} y2={24} stroke="#ff5d4d" strokeWidth={5} strokeLinecap="round" />
        </g>
        <circle cx={130} cy={130} r={10} fill="var(--u-ink)" />
      </svg>

      {r.clue && <div className="u-chip u-sun" style={{ fontSize: "1.1rem", padding: "8px 16px" }} dir="auto">{r.clue}</div>}

      {!over && myTurn && iGive && r.clue === null && (
        <form className="u-stack" style={{ width: "100%" }} onSubmit={(e) => { e.preventDefault(); if (clue.trim()) { vibrate("done"); play({ clue: clue.trim() }); setClue(""); } }}>
          <p style={{ textAlign: "center", fontWeight: 700 }}>{ar ? `الهدف: ${r.target}% — اكتب تلميح واحد` : `Target: ${r.target}% — give one clue`}</p>
          <input className="u-field" maxLength={60} dir="auto" value={clue} placeholder={ar ? "اكتب تلميح..." : "Type a clue..."} onChange={(e) => setClue(e.target.value)} />
          <button className="u-btn" disabled={!clue.trim()}>{ar ? "إرسال التلميح" : "Send clue"}</button>
        </form>
      )}
      {!over && myTurn && !iGive && r.clue !== null && (
        <div className="u-stack" style={{ width: "100%" }}>
          <input type="range" min={0} max={100} value={dial} onChange={(e) => setDial(Number(e.target.value))} aria-label={ar ? "المؤشر" : "Dial"} />
          <button className="u-btn" onClick={() => { vibrate("done"); play({ guess: dial }); }}>{ar ? `تثبيت (${dial}%)` : `Lock in (${dial}%)`}</button>
        </div>
      )}
      {!over && !myTurn && <p className="u-quiet">{ar ? "بانتظار الطرف الثاني..." : "Waiting for partner..."}</p>}
      {over && <p className="u-h2">{st.together ? (ar ? "على نفس الموجة! فزتم سوا" : "In sync! Co-op win") : (ar ? `المجموع ${st.total} / ${WAVE_WIN}` : `Total ${st.total} / ${WAVE_WIN}`)}</p>}
    </div>
  );
}
