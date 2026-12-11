"use client";

import { useEffect, useRef } from "react";
import { flashFor } from "@/lib/cinema";
import { FALCON_EVENT, type Reaction } from "@/lib/mascot";
import { usePrefs } from "@/lib/hooks";

/**
 * Logging something is a moment: a beam of gold light sweeps the screen, and closing
 * the whole day lights a flare. One fixed layer each, moved with transform and opacity only.
 */
export function LogFlash() {
  const prefs = usePrefs();
  const sweep = useRef<HTMLSpanElement>(null);
  const flare = useRef<HTMLSpanElement>(null);
  const last = useRef(0);
  const quiet = prefs.quiet;
  useEffect(() => {
    const on = (e: Event) => {
      const kind = flashFor((e as CustomEvent<Reaction>).detail);
      if (!kind || quiet) return;
      if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
      const now = Date.now();
      if (now - last.current < 350) return;
      last.current = now;
      try {
        if (kind === "flare") {
          flare.current?.animate?.(
            [
              { opacity: 0, transform: "scale(0.4)" },
              { opacity: 1, transform: "scale(1)", offset: 0.35 },
              { opacity: 0, transform: "scale(1.25)" },
            ],
            { duration: 1100, easing: "cubic-bezier(0.16, 1, 0.3, 1)" },
          );
        }
        const rtl = document.documentElement.dir === "rtl";
        sweep.current?.animate?.(
          [
            { opacity: 0, transform: `translateX(${rtl ? 70 : -70}%)` },
            { opacity: 1, offset: 0.3 },
            { opacity: 0, transform: `translateX(${rtl ? -70 : 70}%)` },
          ],
          { duration: 760, easing: "cubic-bezier(0.45, 0, 0.2, 1)" },
        );
      } catch {}
    };
    window.addEventListener(FALCON_EVENT, on);
    return () => window.removeEventListener(FALCON_EVENT, on);
  }, [quiet]);
  return (
    <>
      <span ref={sweep} className="flash-sweep" aria-hidden />
      <span ref={flare} className="flash-flare" aria-hidden />
    </>
  );
}
