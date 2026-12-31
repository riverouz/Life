"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { addDays, daysBetween, formatDay, type Day } from "@/lib/dates";
import type { Point } from "@/lib/weightTrend";
import { holdStill } from "@/lib/feel";
import { useI18n } from "@/lib/useI18n";

const H = 220;
const PAD = { top: 16, right: 64, bottom: 28, left: 40 };

/** The waist on its own scale, so centimetres never share an axis with kilos. */
export function WaistChart({ points }: { points: { day: Day; cm: number }[] }) {
  const { t: tr, dir } = useI18n();
  const rtl = dir === "rtl";
  const wrap = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(340);
  const [hover, setHover] = useState<number | null>(null);
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => { if (e.contentRect.width) setWidth(Math.round(e.contentRect.width)); });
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
  const x = (d: Day) => { const at = 8 + ((width - 16) * daysBetween(first, d)) / daySpan; return rtl ? width - at : at; };
  const y = (cm: number) => 8 + ((hi - cm) / span) * 56;
  const path = points.map((p, i) => `${i ? "L" : "M"}${x(p.day).toFixed(1)},${y(p.cm).toFixed(1)}`).join("");
  const last = points.at(-1)!;
  const delta = last.cm - points[0].cm;
  const safeHover = hover != null && hover < points.length ? hover : null;
  const picked = safeHover != null ? points[safeHover] : null;
  const pick = (clientX: number) => {
    const r = wrap.current?.getBoundingClientRect();
    if (!r || r.width <= 0) return;
    const px = clientX - r.left;
    let best = 0;
    for (let i = 1; i < points.length; i++) {
      if (Math.abs(x(points[i].day) - px) < Math.abs(x(points[best].day) - px)) best = i;
    }
    setHover(best);
  };
  const onKey = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "Escape") { setHover(null); return; }
    if (e.key === "Home") { e.preventDefault(); setHover(0); return; }
    if (e.key === "End") { e.preventDefault(); setHover(points.length - 1); return; }
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    const step = (e.key === "ArrowRight") !== rtl ? 1 : -1;
    const base = safeHover ?? points.length - 1;
    setHover(Math.min(points.length - 1, Math.max(0, base + step)));
  };
  return (
    <div>
      <p className="tabular mb-1 min-h-4 text-xs text-ink-2" aria-live="polite">
        {picked
          ? `${formatDay(picked.day, { day: "numeric", month: "short" })} · ${picked.cm.toFixed(1)} ${tr("unit.cm")}`
          : `${delta > 0 ? "+" : ""}${delta.toFixed(1)} ${tr("unit.cm")}`}
      </p>
      <div
        ref={wrap}
        dir="ltr"
        tabIndex={0}
        className="relative touch-pan-y select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--u-ink)]"
        onPointerDown={(e) => pick(e.clientX)}
        onPointerMove={(e) => (e.pointerType === "mouse" || e.buttons) && pick(e.clientX)}
        onPointerLeave={() => setHover(null)}
        onKeyDown={onKey}
      >
        <svg width={width} height={80} role="img" aria-label={tr("waist.chartAria", { cm: last.cm })}>
          <path d={path} fill="none" stroke="var(--v-weight)" strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" />
          <circle cx={x(last.day)} cy={y(last.cm)} r={7} fill="var(--u-paper)" stroke="var(--v-weight)" strokeWidth={4} />
          {picked && (
            <g pointerEvents="none">
              <line x1={x(picked.day)} x2={x(picked.day)} y1={4} y2={76} stroke="var(--ink-2)" strokeWidth={1} />
              <circle cx={x(picked.day)} cy={y(picked.cm)} r={6} fill="var(--accent)" stroke="var(--card)" strokeWidth={2} />
            </g>
          )}
        </svg>
      </div>
    </div>
  );
}

type Domain = { x0: number; x1: number; lo: number; hi: number };

/** The kilo range and day span a set of points needs, padded so the line never touches the edge. */
function domainFor(points: Point[], first: Day, goalKg: number | null, until: Day | null = null): Domain {
  if (!points.length) return { x0: 0, x1: 1, lo: 60, hi: 64 };
  const vals = points.flatMap((p) => [p.kg, p.avg]);
  if (goalKg != null) vals.push(goalKg);
  let lo = Math.floor(Math.min(...vals) - 0.5);
  let hi = Math.ceil(Math.max(...vals) + 0.5);
  if (hi - lo < 4) {
    const mid = (hi + lo) / 2;
    lo = Math.floor(mid - 2);
    hi = Math.ceil(mid + 2);
  }
  const lastX = daysBetween(first, points.at(-1)!.day);
  // "To the wedding" stretches the view to the big day, so the gap left reads at a glance.
  const x1 = until ? Math.max(lastX, daysBetween(first, until)) : lastX;
  const x0 = Math.min(daysBetween(first, points[0].day), x1 - 1);
  return { x0, x1, lo, hi };
}

const TWEEN_MS = 480;

/**
 * Weigh-ins and the 7-day average. All points are drawn and the view glides between ranges,
 * so switching from a month to everything zooms out instead of jumping.
 */
export function WeightChart({ points: all, from, goalKg, wedding = null, toWedding = false }: { points: Point[]; from: Day; goalKg: number | null; wedding?: Day | null; toWedding?: boolean }) {
  const { t: tr, lang } = useI18n();
  // Time runs the way the page reads; `X` turns a place in the plot into one on the screen.
  const rtl = lang === "ar";
  const dirOf = rtl ? "rtl" : "ltr";
  const wrap = useRef<HTMLDivElement>(null);
  const clipId = useId();
  const [width, setWidth] = useState(340);
  const [hover, setHover] = useState<number | null>(null);

  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => { if (e.contentRect.width) setWidth(Math.round(e.contentRect.width)); });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const first = all[0]?.day ?? from;
  const shown = useMemo(() => {
    const s = all.filter((p) => p.day >= from);
    return s.length ? s : all.slice(-1);
  }, [all, from]);
  const target = useMemo(() => domainFor(shown, first, goalKg, toWedding ? wedding : null), [shown, first, goalKg, toWedding, wedding]);
  const [dom, setDom] = useState<Domain>(target);
  const domRef = useRef(dom);

  // Glide from wherever the view is now to the new range.
  useEffect(() => {
    const startDom = domRef.current;
    const reduce = holdStill();
    const t0 = performance.now();
    let frame = 0;
    const step = (now: number) => {
      const k = reduce ? 1 : Math.min(1, (now - t0) / TWEEN_MS);
      const e = 1 - (1 - k) ** 3;
      const mix = (a: number, b: number) => a + (b - a) * e;
      const next = { x0: mix(startDom.x0, target.x0), x1: mix(startDom.x1, target.x1), lo: mix(startDom.lo, target.lo), hi: mix(startDom.hi, target.hi) };
      domRef.current = next;
      setDom(next);
      if (k < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [target]);

  if (!all.length) return null;

  const iw = width - PAD.left - PAD.right;
  const ih = H - PAD.top - PAD.bottom;
  const X = (at: number) => (rtl ? width - at : at), near = rtl ? "end" : "start", far = rtl ? "start" : "end";
  const x = (d: Day) => X(plot(d));
  const plot = (d: Day) => PAD.left + ((daysBetween(first, d) - dom.x0) / Math.max(0.5, dom.x1 - dom.x0)) * iw;
  const y = (kg: number) => PAD.top + ((dom.hi - kg) / Math.max(0.5, dom.hi - dom.lo)) * ih;
  const tickStep = Math.max(1, Math.ceil((target.hi - target.lo) / 4));
  const ticks: number[] = [];
  for (let t = Math.ceil(dom.lo / tickStep) * tickStep; t <= dom.hi; t += tickStep) ticks.push(t);

  const avgPath = all.map((p, i) => `${i ? "L" : "M"}${x(p.day).toFixed(1)},${y(p.avg).toFixed(1)}`).join("");
  const last = all.at(-1)!;
  const safeHover = hover != null && hover < shown.length ? hover : null;
  const h = safeHover != null ? shown[safeHover] : null;
  const startDay = addDays(first, Math.round(target.x0));
  const rangeDelta = shown.length > 1 ? last.avg - shown[0].avg : null;

  const pick = (clientX: number) => {
    const r = wrap.current?.getBoundingClientRect();
    if (!r || r.width <= 0) return;
    const px = clientX - r.left;
    let best = 0;
    for (let i = 1; i < shown.length; i++) {
      if (Math.abs(x(shown[i].day) - px) < Math.abs(x(shown[best].day) - px)) best = i;
    }
    setHover(best);
  };
  const onKey = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (!shown.length) return;
    if (e.key === "Escape") { setHover(null); return; }
    if (e.key === "Home") { e.preventDefault(); setHover(0); return; }
    if (e.key === "End") { e.preventDefault(); setHover(shown.length - 1); return; }
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    const step = (e.key === "ArrowRight") !== rtl ? 1 : -1;
    const base = safeHover ?? shown.length - 1;
    setHover(Math.min(shown.length - 1, Math.max(0, base + step)));
  };

  return (
    <div>
      {/* Readout sits above the plot so a finger never hides the line it's reading. */}
      <div className="mb-2 flex min-h-5 items-center gap-4 text-xs text-ink-2" aria-live="polite">
        {h ? (
          <span className="tabular">
            <span className="font-semibold text-ink">{formatDay(h.day, { weekday: "short", day: "numeric", month: "short" })}</span>
            {" · "}{tr("chart.weighin")} <span className="font-semibold text-ink">{h.kg.toFixed(1)}</span>
            {" · "}{tr("chart.avgShort")} <span className="font-semibold text-ink">{h.avg.toFixed(1)}</span>
          </span>
        ) : (
          <>
            <span className="flex items-center gap-1.5">
              <span className="size-2 rounded-full" style={{ background: "var(--v-weight)", opacity: 0.4 }} /> {tr("chart.weighin")}
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-1 w-4 rounded" style={{ background: "var(--v-weight)" }} /> {tr("chart.avg")}
            </span>
            {rangeDelta !== null && Math.abs(rangeDelta) >= 0.05 && (
              <span className="tabular rounded-full bg-sunken px-2 py-0.5 font-bold text-ink" dir="ltr">
                {`${rangeDelta > 0 ? "+" : "\u2212"}${Math.abs(rangeDelta).toFixed(1)} ${tr("unit.kg")}`}
              </span>
            )}
            <span className="ms-auto text-ink-3">{tr("chart.touch")}</span>
          </>
        )}
      </div>
      <div
        ref={wrap}
        tabIndex={0}
        className="relative touch-pan-y select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--u-ink)]"
        dir="ltr"
        onPointerDown={(e) => pick(e.clientX)}
        onPointerMove={(e) => (e.pointerType === "mouse" || e.buttons) && pick(e.clientX)}
        onPointerLeave={() => setHover(null)}
        onKeyDown={onKey}
      >
        <svg width={width} height={H} role="img" aria-label={tr("wt.chartAria", { kg: last.kg.toFixed(1), avg: last.avg.toFixed(1) })}>
          <defs>
            <clipPath id={clipId}>
              <rect x={rtl ? X(PAD.left + iw + 6) : PAD.left - 6} y={0} width={iw + 12} height={H - PAD.bottom + 6} />
            </clipPath>
          </defs>
          {ticks.map((t) => (
            <g key={t}>
              <line x1={X(PAD.left)} x2={X(width - PAD.right)} y1={y(t)} y2={y(t)} stroke="var(--line)" strokeWidth={1} />
              <text x={X(PAD.left - 8)} y={y(t)} dy="0.32em" textAnchor={far} fontSize={12} fill="var(--ink-3)" className="tabular">
                {t}
              </text>
            </g>
          ))}

          {goalKg != null && (
            <rect
              x={rtl ? X(PAD.left + iw) : PAD.left}
              width={iw}
              y={y(goalKg + 1)}
              height={Math.max(0, y(goalKg - 1) - y(goalKg + 1))}
              rx={6}
              fill="var(--c-food)"
              opacity={0.12}
            />
          )}
          {wedding && plot(wedding) >= PAD.left - 1 && plot(wedding) <= width - PAD.right + 1 && (
            <g>
              <line x1={x(wedding)} x2={x(wedding)} y1={PAD.top} y2={H - PAD.bottom} stroke="var(--c-wedding)" strokeWidth={1.5} strokeDasharray="3 4" />
              <text x={x(wedding)} y={PAD.top - 2} fontSize={12} textAnchor="middle">💍</text>
            </g>
          )}
          {toWedding && wedding && goalKg != null && last.day < wedding && (
            <line x1={x(last.day)} y1={y(last.avg)} x2={x(wedding)} y2={y(goalKg)} stroke="var(--accent)" strokeWidth={1.5} strokeDasharray="2 5" strokeLinecap="round" opacity={0.7} />
          )}
          {goalKg != null && (
            <g>
              <line x1={X(PAD.left)} x2={X(width - PAD.right)} y1={y(goalKg)} y2={y(goalKg)} stroke="var(--ink-2)" strokeWidth={1.5} strokeDasharray="4 4" />
              <text x={X(width - PAD.right + 6)} y={y(goalKg)} dy="0.32em" fontSize={12} fill="var(--ink-2)" fontWeight={600} direction={dirOf} textAnchor="start">
                {tr("pace.goal", { n: goalKg })}
              </text>
            </g>
          )}

          <g clipPath={`url(#${clipId})`}>
            {all.map((p) => (
              <circle key={p.day} cx={x(p.day)} cy={y(p.kg)} r={3} fill="var(--v-weight)" opacity={0.35} />
            ))}
            <path d={avgPath} fill="none" stroke="var(--v-weight)" strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" />
            <circle cx={x(last.day)} cy={y(last.avg)} r={7} fill="var(--u-paper)" stroke="var(--v-weight)" strokeWidth={4} />
          </g>
          <text x={X(plot(last.day) + 9)} y={y(last.avg)} dy="0.32em" fontSize={14} fontWeight={800} textAnchor={near} fill="var(--ink)" className="tabular">
            {last.avg.toFixed(1)}
          </text>

          <text x={X(PAD.left)} y={H - 8} fontSize={12} fill="var(--ink-3)" direction={dirOf} textAnchor="start">
            {formatDay(startDay, { day: "numeric", month: "short" })}
          </text>
          {shown.length > 1 && (
            <text x={X(width - PAD.right)} y={H - 8} fontSize={12} fill="var(--ink-3)" direction={dirOf} textAnchor="end">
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
