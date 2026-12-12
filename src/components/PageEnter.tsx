"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";
import { usePathname } from "next/navigation";

const ORDER = ["/", "/history", "/workout", "/weight", "/care", "/settings"];

/**
 * Changing tabs: the new page rises a few pixels and fades in, quickly, so the next
 * tap is never waiting on it. Transform and opacity only, no scaling of the whole page
 * (that re-rasterises everything on a mid-range phone). Reduce Motion keeps it still.
 */
export function PageEnter({ children }: { children: ReactNode }) {
  const path = usePathname();
  const ref = useRef<HTMLDivElement>(null);
  const curtain = useRef<HTMLSpanElement>(null);
  const prev = useRef<string | null>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const from = prev.current;
    prev.current = path;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce || from == null) return;
    const a = ORDER.indexOf(from);
    const b = ORDER.indexOf(path);
    if (a < 0 || b < 0 || a === b) return;
    const rtl = document.documentElement.dir === "rtl";
    // Moving right through the tabs, the curtain leaves to the right (to the left in Arabic).
    const toEnd = b > a !== rtl;
    try {
      el.animate?.(
        [
          { opacity: 0, transform: "translateY(10px)" },
          { opacity: 1, transform: "none" },
        ],
        { duration: 340, easing: "cubic-bezier(0.16, 1, 0.3, 1)" },
      );
      const c = curtain.current;
      if (c?.animate) {
        c.dataset.dir = toEnd ? "end" : "start";
        c.animate(
          [
            { transform: "translateX(0)", opacity: 1 },
            { transform: `translateX(${toEnd ? 101 : -101}%)`, opacity: 1 },
          ],
          { duration: 520, easing: "cubic-bezier(0.7, 0, 0.2, 1)" },
        );
      }
    } catch {}
  }, [path]);

  return (
    <>
      <div ref={ref}>{children}</div>
      <span ref={curtain} className="curtain" aria-hidden />
    </>
  );
}
