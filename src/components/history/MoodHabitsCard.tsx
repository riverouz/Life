"use client";

import { useEffect, useRef, useState } from "react";
import { dayRange, formatDay, type Day } from "@/lib/dates";
import { MOODS, moodLabel, type MoodLift } from "@/lib/insights";
import { displayName } from "@/lib/i18n";
import { useI18n } from "@/lib/useI18n";
import { Card, CardTitle } from "../ui";

/** How much of a day was done, in five steps. */
export type HeatLevel = 0 | 1 | 2 | 3 | 4;

const PAD_L = 30;
const PAD_R = 8;
const MOOD_H = 112;
const STRIP_GAP = 10;
const STRIP_H = 14;
const H = MOOD_H + STRIP_GAP + STRIP_H + 4;

/** Computes column center X for day `index` of `total`, flowing right-to-left when `rtl` is true. */
export function moodChartX(index: number, total: number, width: number, padL: number, padR: number, rtl: boolean): number {
  const plotW = Math.max(1, width - padL - padR);
  const col = plotW / Math.max(1, total);
  return rtl ? width - padL - col * (index + 0.5) : padL + col * (index + 0.5);
}

/** Maps pointer X offset inside the chart container back to clamped day index `[0, total - 1]`. */
export function moodChartIndexAt(px: number, total: number, width: number, padL: number, padR: number, rtl: boolean): number {
  if (total <= 1) return 0;
  const plotW = Math.max(1, width - padL - padR);
  const col = plotW / total;
  const raw = rtl ? Math.floor((width - padL - px) / col) : Math.floor((px - padL) / col);
  return Math.min(total - 1, Math.max(0, raw));
}

/**
 * Two aligned panels on one time axis (never one chart with two y-scales):
 * mood (1–5) on top, habit completion as a heat strip underneath.
 */
export function MoodHabitsCard({
  from,
  today,
  moods,
  levelOf,
  describe,
  lifts,
}: {
  from: Day;
  today: Day;
  moods: ReadonlyMap<Day, number>;
  levelOf: (d: Day) => HeatLevel | null;
  describe: (d: Day) => string;
  lifts: MoodLift[];
}) {
  const { t, lang } = useI18n();
  const rtl = lang === "ar";
  const wrap = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(320);
  const [hover, setHover] = useState<Day | null>(null);

  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => { if (e.contentRect.width) setWidth(Math.round(e.contentRect.width)); });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const days = dayRange(from, today);
  const logged = days.filter((d) => moods.has(d)).length;
  const col = Math.max(1, width - PAD_L - PAD_R) / Math.max(1, days.length);
  const cx = (i: number) => moodChartX(i, days.length, width, PAD_L, PAD_R, rtl);
  const y = (m: number) => 8 + ((5 - m) / 4) * (MOOD_H - 16);

  // Connect only consecutive logged days; a gap stays a gap.
  let path = "";
  days.forEach((d, i) => {
    const m = moods.get(d);
    if (m == null) return;
    const prev = i > 0 && moods.has(days[i - 1]);
    path += `${prev ? "L" : "M"}${cx(i).toFixed(1)},${y(m).toFixed(1)}`;
  });

  const activeHover = hover && days.includes(hover) ? hover : null;

  const pick = (clientX: number) => {
    const r = wrap.current?.getBoundingClientRect();
    if (!r || r.width <= 0 || !days.length) return;
    setHover(days[moodChartIndexAt(clientX - r.left, days.length, width, PAD_L, PAD_R, rtl)]);
  };

  const onKey = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (!days.length) return;
    if (e.key === "Escape") { setHover(null); return; }
    if (e.key === "Home") { e.preventDefault(); setHover(days[0]); return; }
    if (e.key === "End") { e.preventDefault(); setHover(days[days.length - 1]); return; }
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    const step = (e.key === "ArrowRight") !== rtl ? 1 : -1;
    const cur = activeHover ? days.indexOf(activeHover) : days.length - 1;
    const base = cur < 0 ? days.length - 1 : cur;
    setHover(days[Math.min(days.length - 1, Math.max(0, base + step))]);
  };

  const axisStart = rtl ? PAD_R : PAD_L;
  const axisEnd = rtl ? width - PAD_L : width - PAD_R;
  const labelX = rtl ? width - PAD_L + 6 : PAD_L - 6;
  const labelAnchor = rtl ? "start" : "end";

  return (
    <Card className="st-paper" data-paper>
      <CardTitle icon="🙂" tone="mood">{t("mh.title")}</CardTitle>
      {logged < 2 ? (
        <p className="text-ink-2">
          {t("mh.empty")}
        </p>
      ) : (
        <>
          <p className="tabular mb-2 min-h-5 text-xs text-ink-2" aria-live="polite">
            {activeHover ? (
              <>
                <span className="font-semibold text-ink">{formatDay(activeHover, { weekday: "short", day: "numeric", month: "short" })}</span>
                {" · "}
                {describe(activeHover)}
              </>
            ) : (
              t("mh.last", { n: days.length })
            )}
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
            <svg width={width} height={H} role="img" aria-label={t("mh.aria", { n: days.length })}>
              {[1, 3, 5].map((m) => (
                <g key={m}>
                  <line x1={axisStart} x2={axisEnd} y1={y(m)} y2={y(m)} stroke="var(--line)" />
                  <text x={labelX} y={y(m)} dy="0.35em" textAnchor={labelAnchor} fontSize={13}>
                    {MOODS[m - 1].emoji}
                  </text>
                </g>
              ))}
              {activeHover && (
                <rect
                  x={cx(days.indexOf(activeHover)) - col / 2}
                  y={0}
                  width={col}
                  height={H}
                  fill="var(--ink)"
                  opacity={0.07}
                  rx={3}
                />
              )}
              <path d={path} fill="none" stroke="var(--accent)" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
              {days.map((d, i) => {
                const m = moods.get(d);
                return m == null ? null : (
                  <circle key={d} cx={cx(i)} cy={y(m)} r={4} fill="var(--accent)" stroke="var(--card)" strokeWidth={2} />
                );
              })}
              <text x={labelX} y={MOOD_H + STRIP_GAP + STRIP_H / 2} dy="0.35em" textAnchor={labelAnchor} fontSize={13} aria-hidden>
                ✓
              </text>
              {days.map((d, i) => {
                const lvl = levelOf(d);
                return (
                  <rect
                    key={d}
                    x={cx(i) - col / 2 + 1}
                    y={MOOD_H + STRIP_GAP}
                    width={Math.max(1, col - 2)}
                    height={STRIP_H}
                    rx={2}
                    fill={`var(--heat-${lvl ?? 0})`}
                  />
                );
              })}
            </svg>
          </div>
        </>
      )}

      {lifts.length > 0 ? (
        <ul className="mt-4 space-y-2">
          {lifts.slice(0, 3).map((l) => {
            const diff = l.withAvg - l.withoutAvg;
            return (
              <li key={l.habit.id} className="st-paper rounded-2xl bg-sunken p-3 text-[0.9375rem]" data-paper>
                <p className="font-semibold">
                  <span aria-hidden>{l.habit.emoji}</span> <bdi>{displayName(l.habit.name, lang)}</bdi>
                </p>
                <p className="tabular text-ink-2">
                  {Math.abs(diff) < 0.3 ? (
                    <>{t("mh.same", { a: l.withAvg.toFixed(1), b: l.withoutAvg.toFixed(1) })}</>
                  ) : (
                    <>
                      {t("mh.with")} <b className="text-ink">{l.withAvg.toFixed(1)}</b> ({moodLabel(l.withAvg, lang)}) · {t("mh.without")}{" "}
                      <b className="text-ink">{l.withoutAvg.toFixed(1)}</b>
                    </>
                  )}
                </p>
              </li>
            );
          })}
          <li className="px-1 text-xs text-ink-3">
            {t("mh.note")}
          </li>
        </ul>
      ) : (
        logged >= 2 && (
          <p className="mt-3 text-sm text-ink-3">
            {t("mh.wait")}
          </p>
        )
      )}
    </Card>
  );
}
