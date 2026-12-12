"use client";

import { useEffect } from "react";

/** After this long with no touch, scroll or key, decorative loops pause. */
export const CALM_AFTER_MS = 25_000;
/** How long after the last scroll event the page counts as still scrolling. */
const SCROLL_SETTLE_MS = 180;

/**
 * Keeps the frame budget for what you are doing. While you scroll, and after a stretch with
 * no input, `html` gets `data-scrolling` or `data-calm` and the CSS pauses the garden, Saqr's
 * idle loops and the water waves. Any touch brings them back exactly where they stopped.
 */
export function MotionCalm() {
  useEffect(() => {
    const root = document.documentElement;
    let calm: number | undefined;
    let still: number | undefined;
    const wake = () => {
      if (root.hasAttribute("data-calm")) root.removeAttribute("data-calm");
      window.clearTimeout(calm);
      calm = window.setTimeout(() => root.setAttribute("data-calm", ""), CALM_AFTER_MS);
    };
    const onScroll = () => {
      if (!root.hasAttribute("data-scrolling")) root.setAttribute("data-scrolling", "");
      window.clearTimeout(still);
      still = window.setTimeout(() => root.removeAttribute("data-scrolling"), SCROLL_SETTLE_MS);
      wake();
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") wake();
    };
    wake();
    const opts = { passive: true } as const;
    window.addEventListener("pointerdown", wake, opts);
    window.addEventListener("keydown", wake);
    window.addEventListener("scroll", onScroll, opts);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearTimeout(calm);
      window.clearTimeout(still);
      window.removeEventListener("pointerdown", wake);
      window.removeEventListener("keydown", wake);
      window.removeEventListener("scroll", onScroll);
      document.removeEventListener("visibilitychange", onVisible);
      root.removeAttribute("data-calm");
      root.removeAttribute("data-scrolling");
    };
  }, []);
  return null;
}
