"use client";
import { useEffect, useState } from "react";
import { onLive, sendLive } from "@/lib/duo/store";
import { vibrate } from "../../ui";
import { Over } from "../parts";
import type { Us } from "../useUs";

/** Synced 3-2-1 Watch Together timer and live reactions over live channel. */
export function Couch({ us, close }: { us: Us; close: () => void }) {
  const ar = us.lang === "ar";
  const [count, setCount] = useState<number | null>(null);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [float, setFloat] = useState<string | null>(null);

  const launch = () => {
    setCount(3);
    setStartedAt(null);
    let n = 3;
    const id = setInterval(() => {
      n--;
      vibrate("tick");
      if (n <= 0) {
        clearInterval(id);
        setCount(null);
        setStartedAt(Date.now());
      } else setCount(n);
    }, 1000);
  };

  useEffect(() => onLive("couch", (p) => {
    if (p.go) launch();
    if (typeof p.rx === "string") {
      setFloat(p.rx);
      setTimeout(() => setFloat(null), 1400);
    }
  }), []);

  useEffect(() => {
    if (!startedAt) return;
    const id = setInterval(() => setElapsed(Math.floor((Date.now() - startedAt) / 1000)), 500);
    return () => clearInterval(id);
  }, [startedAt]);

  const fmt = (s: number) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;

  return (
    <Over title={ar ? "مشاهدة سوا" : "Watch Together"} tone="u-skybg" onClose={close}>
      <div className="u-pad u-stack" style={{ alignItems: "center", gap: 18, paddingBlock: 32 }}>
        <div style={{ fontSize: "3.5rem" }} aria-hidden>🍿</div>
        <p className="u-big u-num" style={{ fontSize: "3.2rem" }}>{count !== null ? count : fmt(elapsed)}</p>
        {float && <div className="u-pop" style={{ fontSize: "2.8rem" }}>{float}</div>}
        <button className="u-btn" onClick={() => { vibrate("confirm"); sendLive("couch", { go: 1 }); launch(); }}>
          {startedAt ? (ar ? "إعادة 3-2-1" : "Restart 3-2-1") : (ar ? "ابدأ 3-2-1 سوا" : "Sync 3-2-1 Play")}
        </button>
        <div className="up-qchips" style={{ justifyContent: "center" }}>
          {["😂", "😭", "❤️", "🍿", "😱"].map((rx) => (
            <button key={rx} type="button" style={{ fontSize: "1.4rem" }} onClick={() => { vibrate("tap"); sendLive("couch", { rx }); setFloat(rx); setTimeout(() => setFloat(null), 1400); }}>{rx}</button>
          ))}
        </div>
      </div>
    </Over>
  );
}
