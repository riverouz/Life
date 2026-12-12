"use client";

import { useEffect, useState } from "react";
import { vibrate } from "@/lib/haptics";
import { Icon, iconFor } from "./Icon";

/** A sliding segmented control. The choice is remembered per page. */
export function Segments<T extends string>({
  items,
  value,
  onChange,
}: {
  items: { id: T; label: string; emoji?: string }[];
  value: T;
  onChange: (v: T) => void;
}) {
  const i = Math.max(0, items.findIndex((x) => x.id === value));
  return (
    <div className="seg card sticky top-[calc(env(safe-area-inset-top)+8px)] z-20" role="tablist" style={{ ["--n" as string]: items.length, ["--i" as string]: i }}>
      <span className="seg-pill" aria-hidden />
      {items.map((it) => (
        <button
          key={it.id}
          role="tab"
          aria-selected={it.id === value}
          onClick={() => {
            if (it.id === value) return;
            vibrate("tick");
            onChange(it.id);
          }}
          className="seg-btn press"
        >
          {/* Five tabs don't fit a phone with every icon, so only the open one keeps it. */}
          {it.emoji && (items.length < 5 || it.id === value) && (iconFor(it.emoji) ? <Icon name={iconFor(it.emoji)!} className="size-4 shrink-0" /> : <span aria-hidden>{it.emoji}</span>)}
          {it.label}
        </button>
      ))}
    </div>
  );
}

export function useSegment<T extends string>(key: string, fallback: T, allowed: readonly T[]): [T, (v: T) => void] {
  const [v, setV] = useState<T>(fallback);
  useEffect(() => {
    try {
      const saved = sessionStorage.getItem(`seg-${key}`) as T | null;
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (saved && allowed.includes(saved)) setV(saved);
    } catch {}
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  const set = (next: T) => {
    setV(next);
    try {
      sessionStorage.setItem(`seg-${key}`, next);
    } catch {}
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  return [v, set];
}

/** Which way the last tab change went, so the new panel can slide in from that side. */
export function useSegDir<T extends string>(value: T, order: readonly T[]): "fwd" | "back" | undefined {
  const [s, setS] = useState<{ v: T; dir: "fwd" | "back" | undefined }>({ v: value, dir: undefined });
  if (s.v !== value) {
    const dir = order.indexOf(value) > order.indexOf(s.v) ? "fwd" : "back";
    setS({ v: value, dir });
    return dir;
  }
  return s.dir;
}
