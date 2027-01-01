"use client";
import { useId, useRef, type ReactNode } from "react";
import { useSeen } from "@/lib/useSeen";

/** Rings one inside the other. Each fills as far as its part of the day got; a full one closes and shines. */
export function Rings({ parts, size, width = 13, gap = 4, children, label }: { parts: { id: string; v: number; hue: string }[]; size: number; width?: number; gap?: number; children?: ReactNode; label?: string }) {
  const box = useRef<HTMLSpanElement>(null), seen = useSeen(box), id = useId();
  return (
    <span ref={box} className="v-rings" data-seen={seen || undefined} style={{ width: `${size / 16}rem`, height: `${size / 16}rem` }} role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      <svg viewBox={`0 0 ${size} ${size}`}>
        {parts.map((p, i) => {
          const r = Math.max(1, size / 2 - width / 2 - i * (width + gap));
          const v = Number.isFinite(p.v) ? Math.min(1, Math.max(0, p.v)) : 0;
          return (
            <g key={p.id} transform={`rotate(-90 ${size / 2} ${size / 2})`} style={{ color: p.hue }}>
              <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="currentColor" strokeWidth={width} className="v-ring-off" />
              {v > 0 && <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="currentColor" strokeWidth={width} strokeLinecap="round" pathLength={100} className="v-ring-on" style={{ strokeDasharray: "100 100", strokeDashoffset: v >= 1 ? 0 : 100 - Math.max(1, v * 100), transitionDelay: `${i * 70}ms` }} key={`${id}${p.id}`} />}
            </g>
          );
        })}
      </svg>
      {children && <span className="v-ring-in">{children}</span>}
    </span>
  );
}
