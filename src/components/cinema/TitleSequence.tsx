"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { useEffect, useLayoutEffect, useState } from "react";
import { shouldRunTitles, titlesFrom } from "@/lib/cinema";
import { db } from "@/lib/db";
import { normalizePrefs } from "@/lib/prefs";
import { CountUp } from "./CountUp";

const HOLD_MS = 1750;
const OUT_MS = 720;

/**
 * The first open of the day plays opening titles: black screen, a gold line, the countdown
 * rolls down to today's number, then the screen splits open onto Today. A tap skips it.
 */
export function TitleSequence({ left, today, unit }: { left: number; today: string; unit: string }) {
  const key = `life-titles-${today}`;
  // Wait until the saved preferences are read, so quiet mode and the first-open welcome are known.
  const saved = useLiveQuery(async () => ({ e: await db.entries.get("prefs") }), []);
  const [phase, setPhase] = useState<"wait" | "off" | "on" | "out">("wait");
  if (phase === "wait" && saved) {
    const prefs = saved.e && !saved.e.deleted ? normalizePrefs(saved.e.data) : null;
    let seenToday = true;
    try {
      seenToday = localStorage.getItem(key) === "1";
    } catch {}
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    // No saved prefs yet means the welcome is about to show: stay out of its way.
    const blocked = !prefs || !prefs.seen.includes("welcome");
    setPhase(shouldRunTitles({ left, quiet: prefs?.quiet ?? false, reduce, seenToday, blocked }) ? "on" : "off");
  }

  useLayoutEffect(() => {
    if (phase !== "on") return;
    // Saqr's fly-in waits for the curtain to open.
    document.documentElement.setAttribute("data-titles", "");
    try {
      localStorage.setItem(key, "1");
    } catch {}
  }, [phase, key]);

  useEffect(() => {
    if (phase === "on") {
      const id = window.setTimeout(() => setPhase("out"), HOLD_MS);
      return () => window.clearTimeout(id);
    }
    if (phase === "out") {
      const id = window.setTimeout(() => {
        setPhase("off");
        document.documentElement.removeAttribute("data-titles");
      }, OUT_MS);
      return () => window.clearTimeout(id);
    }
  }, [phase]);

  useEffect(() => () => document.documentElement.removeAttribute("data-titles"), []);

  if (phase === "off" || phase === "wait") return null;
  return (
    <div className={`titles${phase === "out" ? " titles-out" : ""}`} onClick={() => setPhase("out")} aria-hidden>
      <span className="titles-half titles-top" />
      <span className="titles-half titles-bottom" />
      <span className="titles-glow" />
      <div className="titles-copy">
        <span className="titles-line" />
        <p className="titles-count figure">
          <span className="reel-line">
            <span className="reel gold-text">
              <CountUp value={left} from={titlesFrom(left)} ms={1300} delay={260} />
            </span>
          </span>
        </p>
        <p className="titles-unit">{unit}</p>
      </div>
    </div>
  );
}
