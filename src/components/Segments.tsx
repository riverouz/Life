"use client";

import { useEffect, useState } from "react";
import { vibrate } from "@/lib/haptics";
import { useI18n } from "@/lib/useI18n";
import { Icon, iconFor } from "./Icon";

export function nextTabId<T extends string>(ids: readonly T[], current: T, key: string, rtl: boolean): T | null {
  if (ids.length < 2) return null;
  if (key === "Home") return ids[0] !== current ? ids[0] : null;
  if (key === "End") {
    const last = ids[ids.length - 1];
    return last !== current ? last : null;
  }
  if (key !== "ArrowLeft" && key !== "ArrowRight") return null;
  const delta = (key === "ArrowRight" ? 1 : -1) * (rtl ? -1 : 1);
  const idx = Math.max(0, ids.indexOf(current));
  const next = ids[(idx + delta + ids.length) % ids.length];
  return next !== current ? next : null;
}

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
  const { dir } = useI18n();
  const i = Math.max(0, items.findIndex((x) => x.id === value));
  return (
    <div
      className="seg card"
      role="tablist"
      style={{ ["--n" as string]: items.length, ["--i" as string]: i }}
      onKeyDown={(e) => {
        const ids = items.map((x) => x.id);
        const next = nextTabId(ids, value, e.key, dir === "rtl");
        if (next === null) return;
        e.preventDefault();
        vibrate("tick");
        onChange(next);
        e.currentTarget.querySelectorAll<HTMLButtonElement>("[role='tab']")[ids.indexOf(next)]?.focus();
      }}
    >
      <span className="seg-pill" aria-hidden />
      {items.map((it) => (
        <button
          key={it.id}
          data-paper
          role="tab"
          aria-selected={it.id === value}
          onClick={() => {
            if (it.id === value) return;
            vibrate("tick");
            onChange(it.id);
          }}
          className="seg-btn press"
        >
          {/* Four or more tabs don't fit a phone with icons, so words alone keep every label whole. */}
          {it.emoji && items.length < 4 && (iconFor(it.emoji) ? <Icon name={iconFor(it.emoji)!} className="size-4 shrink-0" /> : <span aria-hidden>{it.emoji}</span>)}
          {it.label}
        </button>
      ))}
    </div>
  );
}

const SEG = "life-seg";
/** Picks a page's tab from elsewhere, whether that page is open or not. */
export function setSegment(key: string, v: string): void {
  try {
    sessionStorage.setItem(`seg-${key}`, v);
  } catch {}
  window.dispatchEvent(new CustomEvent(SEG, { detail: { key, v } }));
}

export function useSegment<T extends string>(key: string, fallback: T, allowed: readonly T[]): [T, (v: T) => void] {
  const [v, setV] = useState<T>(fallback);
  useEffect(() => {
    try {
      const saved = sessionStorage.getItem(`seg-${key}`) as T | null;
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (saved && allowed.includes(saved)) setV(saved);
    } catch {}
    const on = (e: Event) => {
      const d = (e as CustomEvent<{ key: string; v: T }>).detail;
      if (d.key === key && allowed.includes(d.v)) setV(d.v);
    };
    window.addEventListener(SEG, on);
    return () => window.removeEventListener(SEG, on);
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
