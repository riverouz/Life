"use client";
import { useEffect, useRef, useState } from "react";
import { buildPulsePattern, sanitizeBeats } from "@/lib/duo/pulse";
import { onLive, sendLive } from "@/lib/duo/store";
import { vibrate } from "../ui";
import type { Us } from "./useUs";

/** Rhythmic live heartbeat tap pad synced over the existing live channel. */
export function PulsePad({ us }: { us: Us }) {
  const ar = us.lang === "ar";
  const [beating, setBeating] = useState(false);
  const taps = useRef<number[]>([]);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => onLive("pulse", (p) => {
    const beats = sanitizeBeats(p.beats);
    if (!beats.length) return;
    setBeating(true);
    try { navigator.vibrate?.(beats); } catch {}
    setTimeout(() => setBeating(false), 1200);
  }), []);

  const tap = () => {
    vibrate("confirm");
    setBeating(true);
    setTimeout(() => setBeating(false), 240);
    taps.current.push(Date.now());
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      const beats = buildPulsePattern(taps.current);
      taps.current = [];
      sendLive("pulse", { beats });
    }, 550);
  };

  return (
    <button type="button" className={`u-round ${beating ? "u-coral" : "u-mist"}`} aria-label={ar ? "نبضة قلب" : "Heartbeat pulse"} onClick={tap}>
      ❤️
    </button>
  );
}
