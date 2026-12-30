"use client";

import type { ReactNode } from "react";

/** Where each segment of the ring starts and ends (degrees, 0 at the top, clockwise). Pure, so it's tested. */
export function ringSegments(n: number, gapDeg = 3.2): { from: number; to: number }[] {
  if (!(n > 0) || !Number.isFinite(n)) return [];
  const step = 360 / n;
  const gap = Math.max(0, Math.min(gapDeg, step * 0.8));
  return Array.from({ length: n }, (_, i) => ({ from: i * step + gap / 2, to: (i + 1) * step - gap / 2 }));
}

/**
 * Colours for each segment when the ring is split into parts (like a storage chart):
 * each part lights its share of the ring in its own colour, in order. Null = unlit.
 */
export function partHues(parts: { value: number; hue: string }[], n: number): (string | null)[] {
  const out: (string | null)[] = Array(n).fill(null);
  let acc = 0;
  let from = 0;
  for (const p of parts) {
    acc += Number.isFinite(p.value) && p.value > 0 ? p.value : 0;
    const to = Math.min(n, Math.round(acc * n));
    for (let i = from; i < to; i++) out[i] = p.hue;
    from = Math.max(from, to);
  }
  return out;
}

/** How many segments light up for a value between 0 and 1 (any progress at all shows one). */
export function litCount(value: number, n: number): number {
  if (!(value > 0) || !(n > 0)) return 0;
  return Math.min(n, Math.max(1, Math.round(value * n)));
}

function arc(cx: number, cy: number, r: number, from: number, to: number) {
  const p = (deg: number) => {
    const a = ((deg - 90) * Math.PI) / 180;
    return `${(cx + r * Math.cos(a)).toFixed(2)} ${(cy + r * Math.sin(a)).toFixed(2)}`;
  };
  return `M ${p(from)} A ${r} ${r} 0 ${to - from > 180 ? 1 : 0} 1 ${p(to)}`;
}

/**
 * A ring made of short rounded segments, like a storage gauge. The lit ones fill in
 * one after another when it appears. Colours come from CSS variables, so it suits both themes.
 */
export function SegRing({
  value,
  size = 140,
  thickness = 12,
  segments = 24,
  hue = "var(--accent)",
  children,
  label,
  parts,
}: {
  value: number;
  size?: number;
  thickness?: number;
  segments?: number;
  hue?: string;
  children?: ReactNode;
  label?: string;
  /** Split the lit part into coloured shares instead of one hue. */
  parts?: { value: number; hue: string }[];
}) {
  const r = (size - thickness) / 2;
  const c = size / 2;
  const hues = parts ? partHues(parts, segments) : null;
  const lit = hues ? hues.filter(Boolean).length : litCount(value, segments);
  return (
    <div className="relative grid shrink-0 place-items-center" style={{ width: size, height: size }} role={label ? "img" : undefined} aria-label={label}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="ring-in absolute inset-0" aria-hidden>
        {ringSegments(segments).map((s, i) => (
          <path
            key={i}
            d={arc(c, c, r, s.from, s.to)}
            fill="none"
            strokeWidth={thickness}
            strokeLinecap="butt"
            className="ring-seg"
            style={{
              stroke: (hues ? hues[i] : i < lit ? hue : null) ?? "var(--ring-off, var(--sunken))",
              animationDelay: `${Math.min(i, lit) * 22}ms`,
              transformBox: "fill-box",
              transformOrigin: "center",
            }}
          />
        ))}
      </svg>
      <div className="relative flex flex-col items-center text-center">{children}</div>
    </div>
  );
}
