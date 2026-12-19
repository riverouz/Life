"use client";

import type { ReactNode } from "react";

type Ring = { value: number; hue: string; label: string };

/**
 * Three rings, one inside the other: habits outside, sleep in the middle, water inside.
 * One look says how the day is going. Each ring fills from the top, clockwise.
 */
export function DayRings({ rings, size = 100, children, label }: { rings: Ring[]; size?: number; children?: ReactNode; label: string }) {
  const stroke = Math.round(size * 0.07);
  const gap = Math.max(2, Math.round(size * 0.018));
  const c = size / 2;
  return (
    <div className="day-rings" style={{ width: size, height: size }} role="img" aria-label={label}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden>
        {rings.map((r, i) => {
          const rad = c - stroke / 2 - i * (stroke + gap);
          const len = 2 * Math.PI * rad;
          const v = Math.max(0, Math.min(1, Number.isFinite(r.value) ? r.value : 0));
          return (
            <g key={i} style={{ color: r.hue }}>
              <circle cx={c} cy={c} r={rad} fill="none" stroke="currentColor" strokeOpacity={0.16} strokeWidth={stroke} />
              <circle
                className="day-ring-fill"
                cx={c}
                cy={c}
                r={rad}
                fill="none"
                stroke="currentColor"
                strokeWidth={stroke}
                strokeLinecap="round"
                strokeDasharray={`${len} ${len}`}
                strokeDashoffset={len * (1 - Math.max(v, v > 0 ? 0.02 : 0))}
                transform={`rotate(-90 ${c} ${c})`}
                style={{ opacity: v > 0 ? 1 : 0 }}
              />
            </g>
          );
        })}
      </svg>
      {children && <div className="day-rings-mid">{children}</div>}
    </div>
  );
}
