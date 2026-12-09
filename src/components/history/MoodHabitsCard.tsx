"use client";

import { useEffect, useRef, useState } from "react";
import { dayRange, formatDay, type Day } from "@/lib/dates";
import { MOODS, moodLabel, type MoodLift } from "@/lib/insights";
import { Card, CardTitle } from "../ui";
import type { HeatLevel } from "./Heatmap";

const PAD_L = 30;
const PAD_R = 8;
const MOOD_H = 112;
const STRIP_GAP = 10;
const STRIP_H = 14;
const H = MOOD_H + STRIP_GAP + STRIP_H + 4;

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
  const wrap = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(320);
  const [hover, setHover] = useState<Day | null>(null);

  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setWidth(Math.round(e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const days = dayRange(from, today);
  const logged = days.filter((d) => moods.has(d)).length;
  const col = (width - PAD_L - PAD_R) / days.length;
  const cx = (i: number) => PAD_L + col * (i + 0.5);
  const y = (m: number) => 8 + ((5 - m) / 4) * (MOOD_H - 16);

  // Connect only consecutive logged days; a gap stays a gap.
  let path = "";
  days.forEach((d, i) => {
    const m = moods.get(d);
    if (m == null) return;
    const prev = i > 0 && moods.has(days[i - 1]);
    path += `${prev ? "L" : "M"}${cx(i).toFixed(1)},${y(m).toFixed(1)}`;
  });

  const pick = (clientX: number) => {
    const r = wrap.current!.getBoundingClientRect();
    const i = Math.floor((clientX - r.left - PAD_L) / col);
    setHover(days[Math.min(days.length - 1, Math.max(0, i))]);
  };

  return (
    <Card>
      <CardTitle>Mood &amp; habits</CardTitle>
      {logged < 2 ? (
        <p className="text-ink-2">
          Tap how you feel on Today for a few days and this fills in. Then you can see which habits go with your better days.
        </p>
      ) : (
        <>
          <p className="tabular mb-2 min-h-5 text-xs text-ink-2" aria-live="polite">
            {hover ? (
              <>
                <span className="font-semibold text-ink">{formatDay(hover, { weekday: "short", day: "numeric", month: "short" })}</span>
                {" · "}
                {describe(hover)}
              </>
            ) : (
              `Last ${days.length} days · touch to read`
            )}
          </p>
          <div
            ref={wrap}
            className="relative touch-pan-y select-none"
            onPointerDown={(e) => pick(e.clientX)}
            onPointerMove={(e) => (e.pointerType === "mouse" || e.buttons) && pick(e.clientX)}
            onPointerLeave={() => setHover(null)}
          >
            <svg width={width} height={H} role="img" aria-label={`Mood and habits over the last ${days.length} days`}>
              {[1, 3, 5].map((m) => (
                <g key={m}>
                  <line x1={PAD_L} x2={width - PAD_R} y1={y(m)} y2={y(m)} stroke="var(--line)" />
                  <text x={PAD_L - 6} y={y(m)} dy="0.35em" textAnchor="end" fontSize={13}>
                    {MOODS[m - 1].emoji}
                  </text>
                </g>
              ))}
              {hover && (
                <rect
                  x={cx(days.indexOf(hover)) - col / 2}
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
              <text x={PAD_L - 6} y={MOOD_H + STRIP_GAP + STRIP_H / 2} dy="0.35em" textAnchor="end" fontSize={13} aria-hidden>
                ✓
              </text>
              {days.map((d, i) => {
                const lvl = levelOf(d);
                return (
                  <rect
                    key={d}
                    x={PAD_L + col * i + 1}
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
          <p className="mt-1 text-xs text-ink-3">Line: mood. Strip below: share of habits done that day.</p>
        </>
      )}

      {lifts.length > 0 ? (
        <ul className="mt-4 space-y-2">
          {lifts.slice(0, 3).map((l) => {
            const diff = l.withAvg - l.withoutAvg;
            return (
              <li key={l.habit.id} className="rounded-2xl bg-sunken p-3 text-[15px]">
                <p className="font-semibold">
                  <span aria-hidden>{l.habit.emoji}</span> {l.habit.name}
                </p>
                <p className="tabular text-ink-2">
                  {Math.abs(diff) < 0.3 ? (
                    <>No clear difference in mood yet ({l.withAvg.toFixed(1)} vs {l.withoutAvg.toFixed(1)}).</>
                  ) : (
                    <>
                      Mood on days you did it: <b className="text-ink">{l.withAvg.toFixed(1)}</b> ({moodLabel(l.withAvg)}) vs{" "}
                      <b className="text-ink">{l.withoutAvg.toFixed(1)}</b> on days you didn&apos;t.
                    </>
                  )}
                </p>
              </li>
            );
          })}
          <li className="px-1 text-xs text-ink-3">
            This shows what tends to go together, not proof of cause. Still worth noticing.
          </li>
        </ul>
      ) : (
        logged >= 2 && (
          <p className="mt-3 text-sm text-ink-3">
            After about a week of mood check-ins (with some days on and off each habit), you&apos;ll see which habits go with your better days.
          </p>
        )
      )}
    </Card>
  );
}
