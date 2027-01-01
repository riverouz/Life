"use client";
import { useEffect, useRef, useState } from "react";
import { onLive, sendLive } from "@/lib/duo/store";
import { vibrate } from "../../ui";
import { TicketArt } from "../art/StudioArt";
import { Over } from "../parts";
import type { Us } from "../useUs";

type Floater = { id: number; emoji: string };

/** Synced 3-2-1 Watch Together timer with Pause/Resume, ±10s seek, and live reaction queue. */
export function Couch({ us, close }: { us: Us; close: () => void }) {
  const ar = us.lang === "ar";
  const [count, setCount] = useState<number | null>(null);
  const [running, setRunning] = useState(false);
  const [paused, setPaused] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [floats, setFloats] = useState<Floater[]>([]);

  const countdownRef = useRef<ReturnType<typeof setInterval> | undefined>(undefined);
  const timerRef = useRef<ReturnType<typeof setInterval> | undefined>(undefined);
  const anchorRef = useRef<number | null>(null);
  const elapsedRef = useRef(0);
  const seqRef = useRef(0);
  const floatTimers = useRef<ReturnType<typeof setTimeout>[]>([]);

  useEffect(() => {
    elapsedRef.current = elapsed;
  }, [elapsed]);

  useEffect(() => {
    return () => {
      clearInterval(countdownRef.current);
      clearInterval(timerRef.current);
      for (const id of floatTimers.current) clearTimeout(id);
    };
  }, []);

  const pushRx = (emoji: string) => {
    const id = ++seqRef.current;
    setFloats((prev) => [...prev.slice(-5), { id, emoji }]);
    const t = setTimeout(() => {
      setFloats((prev) => prev.filter((x) => x.id !== id));
    }, 1450);
    floatTimers.current.push(t);
  };

  const launch = () => {
    clearInterval(countdownRef.current);
    anchorRef.current = null;
    setCount(3);
    setRunning(false);
    setPaused(false);
    setElapsed(0);
    let n = 3;
    countdownRef.current = setInterval(() => {
      n--;
      vibrate("tick");
      if (n <= 0) {
        clearInterval(countdownRef.current);
        anchorRef.current = Date.now();
        setCount(null);
        setRunning(true);
        setPaused(false);
      } else {
        setCount(n);
      }
    }, 1000);
  };

  useEffect(() => onLive("couch", (p) => {
    if (p.go) launch();
    if (typeof p.pause === "boolean") setPaused(p.pause);
    if (typeof p.elapsed === "number" && Number.isFinite(p.elapsed)) {
      const next = Math.max(0, Math.round(p.elapsed));
      anchorRef.current = Date.now() - next * 1000;
      setRunning(true);
      setElapsed(next);
    }
    if (typeof p.rx === "string") pushRx(p.rx);
  }), []);

  useEffect(() => {
    clearInterval(timerRef.current);
    if (!running || paused) {
      anchorRef.current = null;
      return;
    }
    anchorRef.current = Date.now() - elapsedRef.current * 1000;
    const sync = () => {
      if (anchorRef.current === null) return;
      setElapsed(Math.max(0, Math.floor((Date.now() - anchorRef.current) / 1000)));
    };
    timerRef.current = setInterval(sync, 500);
    document.addEventListener("visibilitychange", sync);
    return () => {
      clearInterval(timerRef.current);
      document.removeEventListener("visibilitychange", sync);
    };
  }, [running, paused]);

  const togglePause = () => {
    const next = !paused;
    vibrate("tick");
    setPaused(next);
    sendLive("couch", { pause: next, elapsed });
  };

  const togglePauseRef = useRef(togglePause);
  useEffect(() => {
    togglePauseRef.current = togglePause;
  });

  useEffect(() => {
    if (!running) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.code !== "Space" || e.altKey || e.ctrlKey || e.metaKey) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || tag === "BUTTON") return;
      e.preventDefault();
      togglePauseRef.current();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [running]);

  const seek = (delta: number) => {
    const next = Math.max(0, elapsed + delta);
    anchorRef.current = Date.now() - next * 1000;
    vibrate("tick");
    setElapsed(next);
    sendLive("couch", { elapsed: next });
  };

  const fmt = (s: number) => {
    const safe = Number.isFinite(s) && s > 0 ? Math.floor(s) : 0;
    return `${String(Math.floor(safe / 60)).padStart(2, "0")}:${String(safe % 60).padStart(2, "0")}`;
  };

  return (
    <Over title={ar ? "مشاهدة سوا" : "Watch Together"} tone="u-skybg" onClose={close}>
      <div className="u-pad u-stack" style={{ alignItems: "center", gap: 18, paddingBlock: 24 }}>
        <div className="st-paper st-ticket" data-paper>
          <TicketArt size={76} />
          <p className="u-big u-num" style={{ fontSize: "3.1rem", marginBlock: 6 }}>{count !== null ? count : fmt(elapsed)}</p>
          <span className="st-micro">
            {count !== null ? (ar ? "استعدوا سوا..." : "Get ready together...") : paused ? (ar ? "متوقف مؤقتاً" : "Paused") : running ? (ar ? "شغال سوا" : "Playing together") : (ar ? "جاهز للبداية" : "Ready to press play")}
          </span>
          {floats.length > 0 && (
            <div className="st-rx-row" aria-live="polite">
              {floats.map((f) => <span key={f.id} className="u-pop" style={{ fontSize: "2rem" }}>{f.emoji}</span>)}
            </div>
          )}
        </div>

        <button type="button" data-paper className="u-btn" onClick={() => { vibrate("confirm"); sendLive("couch", { go: 1 }); launch(); }}>
          {running ? (ar ? "إعادة 3-2-1" : "Restart 3-2-1") : (ar ? "ابدأ 3-2-1 سوا" : "Sync 3-2-1 Play")}
        </button>

        {running && (
          <div style={{ display: "flex", gap: 8 }}>
            <button type="button" data-paper className="st-chip-btn" onClick={() => seek(-10)}>-10s</button>
            <button type="button" data-paper className="st-chip-btn" data-primary onClick={togglePause}>
              {paused ? (ar ? "تشغيل" : "Resume") : (ar ? "إيقاف مؤقت" : "Pause")}
            </button>
            <button type="button" data-paper className="st-chip-btn" onClick={() => seek(10)}>+10s</button>
          </div>
        )}

        <div className="up-qchips" style={{ justifyContent: "center" }}>
          {["😂", "😭", "❤️", "🍿", "😱"].map((rx) => (
            <button key={rx} type="button" data-paper style={{ fontSize: "1.4rem" }} onClick={() => { vibrate("tap"); sendLive("couch", { rx }); pushRx(rx); }}>{rx}</button>
          ))}
        </div>
      </div>
    </Over>
  );
}
