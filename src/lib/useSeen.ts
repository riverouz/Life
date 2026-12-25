"use client";
import { useEffect, useState, type RefObject } from "react";

/** True from the first time it's really on the screen, above the bar, so what grows does it in front of you. */
export function useSeen(ref: RefObject<Element | null>, /** How far from the screen counts as there. */ margin = "0px 0px -100px 0px"): boolean {
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || seen) return;
    if (typeof IntersectionObserver === "undefined") {
      const id = setTimeout(() => setSeen(true), 0);
      return () => clearTimeout(id);
    }
    const io = new IntersectionObserver((all) => all.some((x) => x.isIntersecting) && setSeen(true), { rootMargin: margin });
    io.observe(el);
    return () => io.disconnect();
  }, [ref, seen, margin]);
  return seen;
}
