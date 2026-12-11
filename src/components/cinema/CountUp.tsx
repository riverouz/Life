"use client";

import { useLayoutEffect, useRef } from "react";
import { countAt } from "@/lib/cinema";

/**
 * A number that rolls up (or down) to its value when it first appears, like a film counter.
 * The text is written straight to the node each frame, so React never re-renders during the roll.
 * Server render and reduced motion show the final value.
 */
export function CountUp({ value, decimals = 0, from = 0, ms = 750, delay = 140 }: { value: number; decimals?: number; from?: number; ms?: number; delay?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const final = value.toFixed(decimals);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || typeof requestAnimationFrame !== "function") return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0;
    const start = performance.now() + delay;
    el.textContent = countAt(value, decimals, 0, from);
    const step = (now: number) => {
      const p = Math.min(1, Math.max(0, (now - start) / ms));
      el.textContent = countAt(value, decimals, p, from);
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(raf);
      el.textContent = final;
    };
  }, [value, decimals, from, ms, delay, final]);
  // React doesn't own the text inside, so writing to it during the roll is safe.
  return <span ref={ref} className="tabular" dangerouslySetInnerHTML={{ __html: final }} />;
}
