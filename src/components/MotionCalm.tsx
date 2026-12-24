"use client";

import { useEffect } from "react";

/** After this long with no touch, scroll or key, decorative loops pause. */
export const CALM_AFTER_MS = 25_000;
/** Everything that moves only to look nice. Each is paused by itself: a mark on `html` would make the
 *  browser work out the looks of the whole page again, just as the finger comes down. */
const LOOPS = ".wh-art, .falcon, .qa-wave, .ph-float, .night, .wave, .u-cloud, .u-stars, .nt-star";

/** Left alone, the page stands still. Any touch brings its loops back exactly where they stopped. */
export function MotionCalm() {
  useEffect(() => {
    let calm: number | undefined;
    let paused: Element[] = [];
    const wake = () => {
      for (const el of paused) el.removeAttribute("data-paused");
      paused = [];
      window.clearTimeout(calm);
      calm = window.setTimeout(() => {
        paused = [...document.querySelectorAll(LOOPS)];
        for (const el of paused) el.setAttribute("data-paused", "");
      }, CALM_AFTER_MS);
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") wake();
    };
    wake();
    const opts = { passive: true } as const;
    window.addEventListener("pointerdown", wake, opts);
    window.addEventListener("keydown", wake);
    window.addEventListener("scroll", wake, opts);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearTimeout(calm);
      for (const el of paused) el.removeAttribute("data-paused");
      window.removeEventListener("pointerdown", wake);
      window.removeEventListener("keydown", wake);
      window.removeEventListener("scroll", wake);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);
  return null;
}
