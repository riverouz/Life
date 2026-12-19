"use client";

import type { CSSProperties } from "react";
import { useI18n } from "@/lib/useI18n";

export interface Glance {
  id: string;
  label: string;
  /** The big figure, already formatted, and its small unit. */
  value: string;
  unit?: string;
  hue: string;
  /** Oldest first; gaps are null. */
  series: (number | null)[];
}

/** A tiny line of the last few values, with a dot on the newest. Nothing when there are fewer than two. */
export function Spark({ series, hue }: { series: (number | null)[]; hue: string }) {
  const pts = series.map((v, i) => [i, v] as const).filter((p): p is readonly [number, number] => p[1] != null);
  if (pts.length < 2) return <span className="glance-spark" aria-hidden />;
  const w = 64;
  const h = 22;
  const lo = Math.min(...pts.map((p) => p[1]));
  const hi = Math.max(...pts.map((p) => p[1]));
  const span = hi - lo || 1;
  const x = (i: number) => (i / Math.max(1, series.length - 1)) * (w - 4) + 2;
  const y = (v: number) => h - 3 - ((v - lo) / span) * (h - 6);
  const d = pts.map(([i, v], k) => `${k ? "L" : "M"}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(" ");
  const [li, lv] = pts[pts.length - 1];
  return (
    <svg className="glance-spark" viewBox={`0 0 ${w} ${h}`} aria-hidden style={{ "--hue": hue } as CSSProperties}>
      <path d={d} fill="none" stroke="var(--hue)" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={x(li)} cy={y(lv)} r="2.4" fill="var(--hue)" />
    </svg>
  );
}

/** Three big numbers with small labels and a tiny trend line each: the week at a glance. */
export function GlanceTiles({ tiles }: { tiles: Glance[] }) {
  const { t } = useI18n();
  if (!tiles.length) return null;
  return (
    <div className="glance" role="list" aria-label={t("glance.aria")}>
      {tiles.map((g) => (
        <div key={g.id} className="glance-tile card" role="listitem" style={{ "--hue": g.hue } as CSSProperties}>
          <p className="glance-label">{g.label}</p>
          <p className="glance-num figure tabular" dir="ltr">
            {g.value}
            {g.unit && <span className="glance-unit">{g.unit}</span>}
          </p>
          <Spark series={g.series} hue={g.hue} />
        </div>
      ))}
    </div>
  );
}
