"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { daysBetween, formatDay, type Day } from "@/lib/dates";
import { vibrate } from "@/lib/haptics";
import { useI18n } from "@/lib/useI18n";
import type { Point } from "@/lib/weightTrend";

const H = 220;
const PAD = { top: 16, right: 64, bottom: 28, left: 40 };

/** The waist on its own scale, so centimetres never share an axis with kilos. */
export function WaistChart({ points }: { points: { day: Day; cm: number }[] }) {
  const wrap = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(340);
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setWidth(Math.round(e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  if (points.length < 2) return null;
  const lo = Math.min(...points.map((p) => p.cm)) - 1;
  const hi = Math.max(...points.map((p) => p.cm)) + 1;
  const span = Math.max(1, hi - lo);
  const first = points[0].day;
  const lastDay = points.at(-1)!.day;
  const daySpan = Math.max(1, daysBetween(first, lastDay));
  const x = (d: Day) => 8 + ((width - 16) * daysBetween(first, d)) / daySpan;
  const y = (cm: number) => 8 + ((hi - cm) / span) * 56;
  const path = points.map((p, i) => `${i ? "L" : "M"}${x(p.day).toFixed(1)},${y(p.cm).toFixed(1)}`).join("");
  const last = points.at(-1)!;
  return (
    <div ref={wrap}>
      <svg width={width} height={80} role="img" aria-label={`Waist, latest ${last.cm} cm`}>
        <path d={path} fill="none" stroke="var(--warm)" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />
        {points.map((p) => (
          <circle key={p.day} cx={x(p.day)} cy={y(p.cm)} r={3.5} fill="var(--warm)" stroke="var(--card)" strokeWidth={2} />
        ))}
      </svg>
    </div>
  );
}

export function WeightChart({ points, goalKg }: { points: Point[]; goalKg: number | null }) {
  const { t } = useI18n();
  const wrap = useRef<HTMLDivElement>(null);
  const hoverRef = useRef<number | null>(null);
  const holdRef = useRef<number | null>(null);
  const [width, setWidth] = useState(340);
  const [hover, setHover] = useState<number | null>(null);

  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setWidth(Math.round(e.contentRect.width)));
    ro.observe(el);
    return () => {
      ro.disconnect();
      if (holdRef.current != null) window.clearTimeout(holdRef.current);
    };
  }, []);

  const geo = useMemo(() => {
    const first = points[0].day;
    const span = Math.max(1, daysBetween(first, points.at(-1)!.day));
    const vals = points.flatMap((p) => [p.kg, p.avg]);
    if (goalKg != null) vals.push(goalKg);
    let lo = Math.floor(Math.min(...vals) - 0.5);
    let hi = Math.ceil(Math.max(...vals) + 0.5);
    if (hi - lo < 4) {
      const mid = (hi + lo) / 2;
      lo = Math.floor(mid - 2);
      hi = Math.ceil(mid + 2);
    }
    const iw = width - PAD.left - PAD.right;
    const ih = H - PAD.top - PAD.bottom;
    const x = (d: Day) => PAD.left + (points.length === 1 ? iw / 2 : (daysBetween(first, d) / span) * iw);
    const y = (kg: number) => PAD.top + ((hi - kg) / (hi - lo)) * ih;
    const step = Math.max(1, Math.ceil((hi - lo) / 4));
    const ticks: number[] = [];
    for (let t = Math.ceil(lo / step) * step; t <= hi; t += step) ticks.push(t);
    return { x, y, ticks, iw };
  }, [points, goalKg, width]);

  const { x, y, ticks } = geo;
  const avgPath = points.map((p, i) => `${i ? "L" : "M"}${x(p.day).toFixed(1)},${y(p.avg).toFixed(1)}`).join("");
  const last = points.at(-1)!;
  const h = hover != null ? points[hover] : null;

  const clearHold = () => {
    if (holdRef.current != null) window.clearTimeout(holdRef.current);
    holdRef.current = null;
  };
  const pick = (clientX: number) => {
    clearHold();
    const r = wrap.current!.getBoundingClientRect();
    const px = clientX - r.left;
    let best = 0;
    for (let i = 1; i < points.length; i++) {
      if (Math.abs(x(points[i].day) - px) < Math.abs(x(points[best].day) - px)) best = i;
    }
    if (best !== hoverRef.current) {
      hoverRef.current = best;
      setHover(best);
      vibrate(6);
    }
  };
  const hold = () => {
    clearHold();
    holdRef.current = window.setTimeout(() => {
      hoverRef.current = null;
      setHover(null);
    }, 1200);
  };

  return (
    <div>
      {/* Readout sits above the plot so a finger never hides the line it's reading. */}
      <div className="mb-2 flex min-h-5 items-center gap-4 text-xs text-ink-2" aria-live="polite">
        {h ? (
          <span className="tabular">
            <span>{formatDay(h.day, { weekday: "short", day: "numeric", month: "short" })}</span>
            {" · "}
            {t("wt.weighIn")} {h.kg.toFixed(1)}
            {" · "}
            <span className="font-semibold text-ink">
              {t("wt.avgLegend")} {h.avg.toFixed(1)}
            </span>
          </span>
        ) : (
          <>
            <span className="flex items-center gap-1.5">
              <span className="size-2.5 rounded-full bg-ink-3 opacity-45" /> {t("wt.weighIn")}
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-1 w-5 rounded bg-accent" /> {t("wt.avgLegend")}
            </span>
            <span className="ms-auto text-ink-3">{t("wt.touch")}</span>
          </>
        )}
      </div>
      <div
        ref={wrap}
        className="relative touch-pan-y select-none"
        onPointerDown={(e) => pick(e.clientX)}
        onPointerMove={(e) => (e.pointerType === "mouse" || e.buttons) && pick(e.clientX)}
        onPointerUp={hold}
        onPointerCancel={hold}
        onPointerLeave={(e) => {
          if (e.pointerType !== "mouse" || e.buttons !== 0) return;
          clearHold();
          hoverRef.current = null;
          setHover(null);
        }}
      >
        <svg width={width} height={H} role="img" aria-label={t("wt.chartAria", { kg: last.kg.toFixed(1), avg: last.avg.toFixed(1) })}>
          {ticks.map((t) => (
            <g key={t}>
              <line x1={PAD.left} x2={width - PAD.right} y1={y(t)} y2={y(t)} stroke="var(--line)" strokeWidth={1} />
              <text x={PAD.left - 8} y={y(t)} dy="0.32em" textAnchor="end" fontSize={11} fill="var(--ink-3)" className="tabular">
                {t}
              </text>
            </g>
          ))}

          {goalKg != null && (
            <g>
              <line
                x1={PAD.left}
                x2={width - PAD.right}
                y1={y(goalKg)}
                y2={y(goalKg)}
                stroke="var(--ink-3)"
                strokeWidth={1}
                strokeDasharray="4 4"
              />
              <text x={width - PAD.right + 6} y={y(goalKg)} dy="0.32em" fontSize={11} fill="var(--ink-3)" fontWeight={600}>
                {t("wt.goalLine", { n: goalKg })}
              </text>
            </g>
          )}

          {points.map((p, i) => (
            <circle
              key={p.day}
              cx={x(p.day)}
              cy={y(p.kg)}
              r={2.5}
              fill={hover === i ? "var(--ink)" : "var(--ink-3)"}
              opacity={hover === i ? 1 : 0.45}
              stroke="var(--card)"
              strokeWidth={2}
            />
          ))}
          <path d={avgPath} fill="none" stroke="var(--accent)" strokeWidth={3.5} strokeLinecap="round" strokeLinejoin="round" />
          <circle cx={x(last.day)} cy={y(last.avg)} r={4.5} fill="var(--accent)" stroke="var(--card)" strokeWidth={2} />
          <text x={x(last.day) + 8} y={y(last.avg)} dy="0.32em" fontSize={12} fontWeight={700} fill="var(--ink)" className="tabular">
            {last.avg.toFixed(1)}
          </text>

          <text x={PAD.left} y={H - 8} fontSize={11} fill="var(--ink-3)">
            {formatDay(points[0].day, { day: "numeric", month: "short" })}
          </text>
          {points.length > 1 && (
            <text x={width - PAD.right} y={H - 8} fontSize={11} fill="var(--ink-3)" textAnchor="end">
              {formatDay(last.day, { day: "numeric", month: "short" })}
            </text>
          )}

          {h && (
            <g pointerEvents="none">
              <line x1={x(h.day)} x2={x(h.day)} y1={PAD.top} y2={H - PAD.bottom} stroke="var(--ink-2)" strokeWidth={1} />
              <circle cx={x(h.day)} cy={y(h.kg)} r={5} fill="var(--ink-2)" stroke="var(--card)" strokeWidth={2} />
              <circle cx={x(h.day)} cy={y(h.avg)} r={5} fill="var(--accent)" stroke="var(--card)" strokeWidth={2} />
            </g>
          )}
        </svg>
      </div>
    </div>
  );
}
