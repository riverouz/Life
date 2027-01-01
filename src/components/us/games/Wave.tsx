"use client";
import { useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { playWave, WAVE_ROUNDS, WAVE_WIN } from "@/lib/duo/games/wave";
import type { MoveRow, Setup, Side } from "@/lib/duo/games/types";
import { vibrate } from "../../ui";
import type { Us } from "../useUs";

export function dialPercentFromPoint(x: number, y: number): number {
  const dx = x - 130;
  const dy = Math.max(0, 130 - y);
  const deg = (Math.atan2(dy, -dx) * 180) / Math.PI; // 0 (left) .. 90 (top) .. 180 (right)
  return Math.max(0, Math.min(100, Math.round((deg / 180) * 100)));
}

export function WaveBoard({ us, setup, moves, myTurn, play, over }: { us: Us; setup: Setup; moves: MoveRow[]; myTurn: boolean; play: (m: Record<string, unknown>) => void; over: boolean }) {
  const { s, lang } = us;
  const ar = lang === "ar";
  const st = playWave(setup, moves);
  const mySide: Side = setup.first === s.me ? 0 : 1;
  const r = st.rounds[st.current];
  const iGive = r.clueGiver === mySide;
  const [clue, setClue] = useState("");
  const [dialState, setDialState] = useState<{ round: number; val: number }>({ round: st.current, val: 50 });
  const dial = dialState.round === st.current ? dialState.val : 50;
  const setDial = (next: number | ((prev: number) => number)) => {
    setDialState((prev) => {
      const cur = prev.round === st.current ? prev.val : 50;
      const val = typeof next === "function" ? next(cur) : next;
      return { round: st.current, val };
    });
  };
  const scrubbing = useRef(false);

  const angle = (v: number) => -90 + (v / 100) * 180;
  const showTarget = over || iGive || r.guess !== null;
  const canScrub = !over && myTurn && !iGive && r.clue !== null;
  const scrubFrom = (e: ReactPointerEvent<SVGSVGElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    if (!box.width || !box.height) return;
    const x = ((e.clientX - box.left) / box.width) * 260;
    const y = ((e.clientY - box.top) / box.height) * 148;
    const next = dialPercentFromPoint(x, y);
    if (next !== dial) {
      if (Math.abs(next - dial) >= 5) vibrate("tick");
      setDial(next);
    }
  };
  const arcPt = (pct: number, radius: number): [number, number] => {
    const rad = ((pct / 100) * 180 - 180) * (Math.PI / 180);
    return [130 + radius * Math.cos(rad), 130 + radius * Math.sin(rad)];
  };
  const wedge = (from: number, to: number, color: string) => {
    const f = Math.max(0, from), t = Math.min(100, to);
    if (t <= f) return null;
    const [x0, y0] = arcPt(f, 108);
    const [x1, y1] = arcPt(t, 108);
    return <path d={`M${x0.toFixed(1)} ${y0.toFixed(1)}A108 108 0 0 1 ${x1.toFixed(1)} ${y1.toFixed(1)}`} fill="none" stroke={color} strokeWidth={22} strokeLinecap="butt" opacity={0.85} />;
  };

  return (
    <div className="u-stack" style={{ gap: 14, width: "100%", alignItems: "center" }}>
      <p className="u-quiet u-num" style={{ fontWeight: 700 }}>
        {ar ? `الجولة ${st.current + 1} / ${WAVE_ROUNDS} · النقاط ${st.total} / ${WAVE_WIN}` : `Round ${st.current + 1} / ${WAVE_ROUNDS} · Score ${st.total} / ${WAVE_WIN}`}
      </p>
      <div className="st-paper" data-paper style={{ width: "100%", padding: "0.95rem 0.9rem", display: "grid", gap: 8, justifyItems: "center" }}>
        <div style={{ display: "flex", justifyContent: "space-between", width: "100%", fontWeight: 800, fontSize: "0.95rem" }}>
          <span>{r.pair[lang][0]}</span>
          <span>{r.pair[lang][1]}</span>
        </div>
        <svg
          viewBox="0 0 260 148"
          data-firm
          data-no-pull
          style={{ width: "100%", maxWidth: 300, touchAction: canScrub ? "none" : undefined, cursor: canScrub ? "pointer" : undefined }}
          aria-label="Spectrum dial"
          onPointerDown={(e) => {
            if (!canScrub) return;
            scrubbing.current = true;
            e.currentTarget.setPointerCapture?.(e.pointerId);
            scrubFrom(e);
          }}
          onPointerMove={(e) => {
            if (!canScrub || !scrubbing.current) return;
            scrubFrom(e);
          }}
          onPointerUp={() => { scrubbing.current = false; }}
          onPointerCancel={() => { scrubbing.current = false; }}
        >
          <path d="M22 130A108 108 0 0 1 238 130" fill="none" stroke="var(--st-edge)" strokeWidth={28} strokeLinecap="round" />
          <path d="M22 130A108 108 0 0 1 238 130" fill="none" stroke="var(--st-paper-3)" strokeWidth={22} strokeLinecap="round" />
          {showTarget && (
            <>
              {wedge(r.target - 22, r.target + 22, "#72b6ff")}
              {wedge(r.target - 12, r.target + 12, "#35b679")}
              {wedge(r.target - 5, r.target + 5, "#ffc531")}
            </>
          )}
          {[0, 25, 50, 75, 100].map((t) => {
            const [x0, y0] = arcPt(t, 90);
            const [x1, y1] = arcPt(t, 96);
            return <line key={t} x1={x0} y1={y0} x2={x1} y2={y1} stroke="var(--u-ink)" strokeWidth={2} strokeLinecap="round" opacity={0.45} />;
          })}
          <g transform={`rotate(${angle(r.guess ?? dial)} 130 130)`}>
            <line x1={130} y1={130} x2={130} y2={24} stroke="#e85342" strokeWidth={5.5} strokeLinecap="round" />
          </g>
          <circle cx={130} cy={130} r={11} fill="var(--u-ink)" stroke="#fff" strokeWidth={3} />
        </svg>
        {showTarget && (
          <div style={{ display: "flex", gap: 10, fontSize: "0.75rem", fontWeight: 800 }}>
            <span style={{ color: "#875c00" }}>● 4pt</span>
            <span style={{ color: "#18633d" }}>● 3pt</span>
            <span style={{ color: "#11588f" }}>● 2pt</span>
          </div>
        )}
      </div>

      {r.clue && <div className="u-chip u-sun st-paper" data-paper style={{ fontSize: "1.1rem", padding: "8px 18px" }} dir="auto">{r.clue}</div>}

      {!over && myTurn && iGive && r.clue === null && (
        <form className="u-stack" style={{ width: "100%" }} onSubmit={(e) => { e.preventDefault(); if (clue.trim()) { vibrate("done"); play({ clue: clue.trim() }); setClue(""); } }}>
          <p style={{ textAlign: "center", fontWeight: 700 }}>{ar ? `الهدف: ${r.target}% — اكتب تلميح واحد` : `Target: ${r.target}% — give one clue`}</p>
          <input
            className="u-field"
            maxLength={60}
            dir="auto"
            value={clue}
            placeholder={ar ? "اكتب تلميح..." : "Type a clue..."}
            onChange={(e) => setClue(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape" && clue) {
                e.preventDefault();
                e.stopPropagation();
                setClue("");
              }
            }}
          />
          <button type="submit" data-paper className="u-btn" disabled={!clue.trim()}>{ar ? "إرسال التلميح" : "Send clue"}</button>
        </form>
      )}
      {!over && myTurn && !iGive && r.clue !== null && (
        <div className="u-stack" style={{ width: "100%", gap: 10 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <button type="button" data-paper className="st-chip-btn" onClick={() => { vibrate("tick"); setDial((d) => Math.max(0, d - 5)); }}>-5</button>
            <input type="range" className="st-wave-range u-grow" min={0} max={100} value={dial} onChange={(e) => setDial(Number(e.target.value))} aria-label={ar ? "المؤشر" : "Dial"} />
            <button type="button" data-paper className="st-chip-btn" onClick={() => { vibrate("tick"); setDial((d) => Math.min(100, d + 5)); }}>+5</button>
          </div>
          <button type="button" data-paper className="u-btn" onClick={() => { vibrate("done"); play({ guess: dial }); }}>{ar ? `تثبيت (${dial}%)` : `Lock in (${dial}%)`}</button>
        </div>
      )}
      {!over && !myTurn && <p className="u-quiet">{ar ? "بانتظار الطرف الثاني..." : "Waiting for partner..."}</p>}
      {over && <p className="u-h2">{st.together ? (ar ? "على نفس الموجة! فزتم سوا" : "In sync! Co-op win") : (ar ? `المجموع ${st.total} / ${WAVE_WIN}` : `Total ${st.total} / ${WAVE_WIN}`)}</p>}
    </div>
  );
}
