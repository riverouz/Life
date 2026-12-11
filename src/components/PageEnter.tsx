"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";
import { usePathname } from "next/navigation";

const ORDER = ["/", "/history", "/workout", "/weight", "/care", "/settings"];

/** Pages slide with the tab you picked. Reduce Motion keeps them still. */
export function PageEnter({ children }: { children: ReactNode }) {
  const path = usePathname();
  const ref = useRef<HTMLDivElement>(null);
  const prev = useRef<string | null>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const from = prev.current;
    prev.current = path;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce || from == null) {
      el.style.animation = "none";
      return;
    }
    const a = ORDER.indexOf(from);
    const b = ORDER.indexOf(path);
    if (a < 0 || b < 0 || a === b) {
      el.style.animation = "none";
      return;
    }
    const rtl = document.documentElement.dir === "rtl";
    const name = b > a !== rtl ? "page-forward" : "page-back";
    el.style.animation = "none";
    void el.offsetWidth;
    el.style.animation = `${name} var(--motion-travel) var(--ease-settle)`;
  }, [path]);

  return <div ref={ref}>{children}</div>;
}
