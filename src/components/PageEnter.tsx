"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";
import { usePathname } from "next/navigation";

// Survives the layout staying up, and a remount, for this browser tab.
const seenPaths = new Set<string>();

/** First visit to a tab eases in. Coming back does not play it again. */
export function PageEnter({ children }: { children: ReactNode }) {
  const path = usePathname();
  const ref = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce || seenPaths.has(path)) {
      el.style.animation = "none";
      return;
    }
    seenPaths.add(path);
    el.style.animation = "none";
    void el.offsetWidth;
    el.style.animation = "";
  }, [path]);

  return (
    <div ref={ref} className="page-enter">
      {children}
    </div>
  );
}
