"use client";
import { useEffect, useRef, useState } from "react";
import { buildPulsePattern, sanitizeBeats } from "@/lib/duo/pulse";
import { onLive, sendLive } from "@/lib/duo/store";
import { toast } from "@/lib/toast";
import { vibrate } from "../ui";
import { PulseArt } from "./art/StudioArt";
import type { Us } from "./useUs";

/** Rhythmic live heartbeat tap pad synced over the existing live channel. */
export function PulsePad({ us }: { us: Us }) {
  const ar = us.lang === "ar";
  const [beating, setBeating] = useState(false);
  const [tapCount, setTapCount] = useState(0);
  const taps = useRef<number[]>([]);
  const sendTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const beatTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const off = onLive("pulse", (p) => {
      const beats = sanitizeBeats(p.beats);
      if (!beats.length) return;
      setBeating(true);
      try { navigator.vibrate?.(beats); } catch {}
      toast("💓", ar ? "نبضة من شريكك" : "Heartbeat from your partner", 1800);
      if (beatTimer.current) clearTimeout(beatTimer.current);
      beatTimer.current = setTimeout(() => setBeating(false), 1200);
    });
    return () => {
      off();
      if (sendTimer.current) clearTimeout(sendTimer.current);
      if (beatTimer.current) clearTimeout(beatTimer.current);
    };
  }, [ar]);

  const tap = () => {
    vibrate("confirm");
    setBeating(true);
    if (beatTimer.current) clearTimeout(beatTimer.current);
    beatTimer.current = setTimeout(() => setBeating(false), 240);
    taps.current.push(Date.now());
    setTapCount(taps.current.length);
    if (sendTimer.current) clearTimeout(sendTimer.current);
    sendTimer.current = setTimeout(() => {
      const beats = buildPulsePattern(taps.current);
      taps.current = [];
      setTapCount(0);
      sendLive("pulse", { beats });
    }, 550);
  };

  return (
    <button type="button" className={`u-round st-pulse-btn ${beating ? "u-coral" : "u-mist"}`} data-beating={beating || undefined} aria-label={ar ? "نبضة قلب" : "Heartbeat pulse"} onClick={tap}>
      <PulseArt size={24} />
      {tapCount > 0 && <b className="st-pulse-badge u-num">×{tapCount}</b>}
    </button>
  );
}
