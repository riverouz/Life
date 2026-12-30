"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { compactDoodle, type DoodleStroke } from "@/lib/duo/chatExtras";
import { playCorpse } from "@/lib/duo/games/corpse";
import { post } from "@/lib/duo/store";
import type { MoveRow, Setup, Side } from "@/lib/duo/games/types";
import { toast } from "@/lib/toast";
import { vibrate } from "../../ui";
import type { Us } from "../useUs";

const INKS = ["#1b2445", "#e85342", "#3f7bf6", "#2d9d66"] as const;

export function CorpseBoard({ us, setup, moves, myTurn, play, over }: { us: Us; setup: Setup; moves: MoveRow[]; myTurn: boolean; play: (m: Record<string, unknown>) => void; over: boolean }) {
  const { s, lang } = us;
  const ar = lang === "ar";
  const st = playCorpse(setup, moves);
  const mySide: Side = setup.first === s.me ? 0 : 1;
  const isTop = st.top === null;
  const cv = useRef<HTMLCanvasElement>(null);
  const [ink, setInk] = useState<string>(INKS[0]);
  const [strokes, setStrokes] = useState<DoodleStroke[]>([]);
  const cur = useRef<[number, number][] | null>(null);
  const clearedRef = useRef<DoodleStroke[] | null>(null);

  const paint = useCallback((list: DoodleStroke[]) => {
    const ctx = cv.current?.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, 300, 180);
    if (!isTop && st.seam) {
      ctx.fillStyle = "#ff5d4d";
      for (const x of st.seam) {
        ctx.beginPath();
        ctx.arc(x, 6, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.lineWidth = 4;
    for (const sk of list) {
      if (sk.pts.length < 2) continue;
      ctx.strokeStyle = sk.c || "#1b2445";
      ctx.beginPath();
      ctx.moveTo(sk.pts[0][0], sk.pts[0][1]);
      for (let i = 1; i < sk.pts.length; i++) ctx.lineTo(sk.pts[i][0], sk.pts[i][1]);
      ctx.stroke();
    }
  }, [isTop, st.seam]);

  // Immediately draw red seam guide dots for Player 2 before their first stroke.
  useEffect(() => {
    paint(strokes);
  }, [paint, strokes]);

  const pt = (e: React.PointerEvent<HTMLCanvasElement>): [number, number] => {
    const r = e.currentTarget.getBoundingClientRect();
    if (!r.width || !r.height) return [150, 90];
    return [
      Math.max(0, Math.min(300, ((e.clientX - r.left) / r.width) * 300)),
      Math.max(0, Math.min(180, ((e.clientY - r.top) / r.height) * 180)),
    ];
  };

  if (over && st.top && st.bottom) {
    const drawPart = (list: DoodleStroke[], dy: number) => list.map((sk, i) => sk.pts.length >= 2 && (
      <path key={i} d={sk.pts.map(([x, y], j) => `${j ? "L" : "M"}${x} ${y + dy}`).join("")} fill="none" stroke={sk.c || "#1b2445"} strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" />
    ));
    return (
      <div className="u-stack" style={{ alignItems: "center", width: "100%", gap: 12 }}>
        <h2 className="u-h2">{ar ? "النتيجة الكاملة!" : "Combined reveal!"}</h2>
        <div className="st-paper" style={{ padding: 6 }}>
          <svg viewBox="0 0 300 360" className="up-doodle-cv" style={{ maxWidth: 300, display: "block" }}>
            {drawPart(st.top, 0)}
            <line x1={0} y1={180} x2={300} y2={180} stroke="#ffc531" strokeDasharray="6 6" strokeWidth={2} />
            {drawPart(st.bottom, 180)}
          </svg>
        </div>
        {s.phase === "paired" && (
          <button
            type="button"
            data-paper
            className="st-chip-btn"
            data-primary
            onClick={() => {
              vibrate("confirm");
              const combined = compactDoodle([
                ...st.top!.map((sk) => ({ ...sk, pts: sk.pts.map(([x, y]) => [x, Math.round(y * 0.66)] as [number, number]) })),
                ...st.bottom!.map((sk) => ({ ...sk, pts: sk.pts.map(([x, y]) => [x, Math.round((y + 180) * 0.66)] as [number, number]) })),
              ], 1800);
              void post({ kind: "text", body: ar ? "رسمتنا المشتركة 🎨" : "Our combined doodle 🎨", meta: { doodle: combined } });
              toast("🎨", ar ? "انرسلت للشات" : "Sent to chat");
            }}
          >
            {ar ? "أرسلها للشات" : "Send to chat"}
          </button>
        )}
      </div>
    );
  }

  if (!myTurn || (isTop ? mySide !== 0 : mySide !== 1)) {
    return <p className="u-quiet" style={{ textAlign: "center", paddingBlock: 32 }}>{ar ? "بانتظار القسم الثاني..." : "Waiting for the other half..."}</p>;
  }

  return (
    <div className="u-stack" style={{ alignItems: "center", width: "100%", gap: 10 }}>
      <p style={{ fontWeight: 700 }}>{isTop ? (ar ? "ارسم القسم الفوك (الراس/فوك)" : "Draw the top half") : (ar ? "كمّل الرسمة من النقطتين الحمر" : "Continue down from the red seam dots")}</p>
      <canvas
        ref={cv}
        width={300}
        height={180}
        data-firm
        data-no-pull
        style={{ touchAction: "none" }}
        className="up-doodle-cv st-paper"
        onPointerDown={(e) => { e.currentTarget.setPointerCapture?.(e.pointerId); cur.current = [pt(e)]; }}
        onPointerMove={(e) => { if (!cur.current) return; cur.current.push(pt(e)); paint([...strokes, { c: ink, pts: cur.current }]); }}
        onPointerUp={() => { if (!cur.current) return; clearedRef.current = null; const next = [...strokes, { c: ink, pts: cur.current }]; cur.current = null; setStrokes(next); paint(next); }}
        onPointerCancel={() => { cur.current = null; paint(strokes); }}
      />
      <div className="up-qchips" style={{ alignItems: "center" }}>
        {INKS.map((c) => (
          <button
            key={c}
            type="button"
            data-paper
            aria-label={c}
            onClick={() => { vibrate("tick"); setInk(c); }}
            style={{ background: c, width: 30, height: 30, borderRadius: "50%", padding: 0, border: ink === c ? "3px solid var(--u-ink)" : "2px solid #fff" }}
          />
        ))}
        <button type="button" data-paper onClick={() => {
          if (!strokes.length && clearedRef.current?.length) {
            const restored = clearedRef.current;
            clearedRef.current = null;
            setStrokes(restored);
            paint(restored);
            return;
          }
          const next = strokes.slice(0, -1);
          setStrokes(next);
          paint(next);
        }}>{ar ? "تراجع" : "Undo"}</button>
        <button type="button" data-paper onClick={() => {
          if (strokes.length) clearedRef.current = strokes;
          setStrokes([]);
          paint([]);
        }}>{ar ? "مسح" : "Clear"}</button>
      </div>
      <button data-paper className="u-btn" disabled={!strokes.length} onClick={() => {
        const packed = compactDoodle(strokes, 1800);
        const low = packed.flatMap((sk) => sk.pts).filter((p) => p[1] > 140).map((p) => p[0]);
        const seam: [number, number] = low.length >= 2 ? [Math.min(...low), Math.max(...low)] : [110, 190];
        vibrate("done");
        play(isTop ? { half: 0, strokes: packed, seam } : { half: 1, strokes: packed });
      }}>{ar ? "إرسال القسم" : "Send half"}</button>
    </div>
  );
}
