"use client";

import { useEffect, useRef, useState } from "react";
import { dayDoneSay, falconSay, firstTickSay, type Say } from "@/lib/mascot";

export const DAY_DONE_EVENT = "life:day-done";
const COLORS = ["#f2c75c", "#fff0b8", "#ffb65c", "#a597ff", "#7fd6b5"];
const PIECES = Array.from({ length: 28 }, (_, i) => ({
  left: (i * 37) % 100,
  delay: ((i * 29) % 50) / 100,
  dur: 1.6 + ((i * 13) % 10) / 10,
  color: COLORS[i % COLORS.length],
  rot: (i * 61) % 360,
  w: 5 + (i % 3) * 2,
}));

/** Fire once when today's list is all done. A short burst over Today, then gone. */
export function celebrateDayDone(day: string) {
  try {
    const key = `life-daydone-${day}`;
    if (localStorage.getItem(key) === "1") return;
    localStorage.setItem(key, "1");
  } catch {}
  window.dispatchEvent(new Event(DAY_DONE_EVENT));
}

export function DayDoneBurst({ quiet }: { quiet: boolean }) {
  const [burst, setBurst] = useState(0);
  useEffect(() => {
    if (quiet) return;
    const on = () => setBurst((n) => n + 1);
    window.addEventListener(DAY_DONE_EVENT, on);
    return () => window.removeEventListener(DAY_DONE_EVENT, on);
  }, [quiet]);
  useEffect(() => {
    if (!burst) return;
    const id = window.setTimeout(() => setBurst(0), 3200);
    return () => window.clearTimeout(id);
  }, [burst]);
  if (!burst) return null;
  return (
    <div key={burst} className="confetti day-done-burst" aria-hidden>
      {PIECES.map((p, i) => (
        <i key={i} style={{ left: `${p.left}%`, animationDelay: `${p.delay}s`, animationDuration: `${p.dur}s`, background: p.color, width: p.w, height: p.w * 1.6, rotate: `${p.rot}deg` }} />
      ))}
    </div>
  );
}

/** Watches the day's list and fires the burst the moment the last row is ticked, not on load. */
export function DayDoneWatch({ done, total, today }: { done: number; total: number; today: string }) {
  const complete = total > 0 && done >= total;
  const was = useRef<boolean | null>(null);
  useEffect(() => {
    if (was.current === false && complete) celebrateDayDone(today);
    was.current = complete;
  }, [complete, today]);
  return null;
}

/**
 * Saqr's word at the two moments of a day that matter: the first tick (which grows the run)
 * and the last one (the day closes). Waits for the spark to land so his line isn't covered.
 */
export function SaqrWatch({ activeToday, run, complete, hour }: { activeToday: boolean; run: number; complete: boolean; hour: number }) {
  const was = useRef<{ active: boolean; complete: boolean } | null>(null);
  useEffect(() => {
    const before = was.current;
    was.current = { active: activeToday, complete };
    if (!before) return;
    let say: Say | null = null;
    if (!before.complete && complete) say = dayDoneSay(run, hour);
    else if (!before.active && activeToday) say = firstTickSay(run - 1);
    if (!say) return;
    const s = say;
    const id = window.setTimeout(() => falconSay(s), 900);
    return () => window.clearTimeout(id);
  }, [activeToday, complete, run, hour]);
  return null;
}
