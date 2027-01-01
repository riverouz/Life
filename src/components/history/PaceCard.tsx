"use client";

import { useState, type CSSProperties, type PointerEvent } from "react";
import { addDays, daysBetween, formatDay, type Day } from "@/lib/dates";
import { vibrate } from "@/lib/haptics";
import type { Key } from "@/lib/i18n";
import { journeyX, type Level, type Pace, type Verdict } from "@/lib/pace";
import type { Point } from "@/lib/weightTrend";
import { useI18n } from "@/lib/useI18n";
import { Falcon, type FalconMood } from "../mascot/Falcon";
import { Icon } from "../Icon";

const VERDICT_HUE: Record<Verdict, string> = {
  ahead: "var(--c-food)",
  on: "var(--c-food)",
  close: "var(--c-mood)",
  behind: "var(--c-body)",
  early: "var(--ink-3)",
};
const VERDICT_MOOD: Record<Verdict, FalconMood> = { ahead: "cheer", on: "proud", close: "happy", behind: "focus", early: "idle" };
const LEVEL_HUE: Record<Level, string> = { good: "var(--c-food)", ok: "var(--c-mood)", low: "var(--c-body)" };

export function paceChartX(frac: number, width: number, rtl: boolean): number {
  const clamped = Math.min(1, Math.max(0, frac));
  return rtl ? width - 12 - clamped * (width - 18) : 6 + clamped * (width - 18);
}

export function paceProgressAt(sx: number, width: number, rtl: boolean): number {
  const span = Math.max(1, width - 18);
  const raw = rtl ? (width - 12 - sx) / span : (sx - 6) / span;
  return Math.min(1, Math.max(0, raw));
}

/** The weight story on one small line: the plan to the goal, the 7-day average so far, the trend carried to the day. Touch to read any day. */
function PaceChart({ points, startKg, goalKg, projectedKg, start, wedding, hue }: { points: Point[]; startKg: number; goalKg: number; projectedKg: number | null; start: Day; wedding: Day; hue: string }) {
  const { t, dir } = useI18n();
  const rtl = dir === "rtl";
  const [pick, setPick] = useState<{ day: Day; kg: number; trend: boolean } | null>(null);
  const W = 300;
  const H = 74;
  const seen = points.filter((p) => p.day >= start);
  const kgs = [startKg, goalKg, ...seen.map((p) => p.avg), ...(projectedKg != null ? [projectedKg] : [])];
  const top = Math.max(...kgs) + 0.5;
  const bottom = Math.min(...kgs) - 0.5;
  const x = (d: Day) => paceChartX(journeyX(d, start, wedding), W, rtl);
  const y = (kg: number) => 8 + ((top - kg) / Math.max(0.1, top - bottom)) * (H - 16);
  const line = seen.map((p) => `${x(p.day).toFixed(1)},${y(p.avg).toFixed(1)}`).join(" ");
  const last = seen.at(-1);
  const stops = [
    ...seen.map((p) => ({ day: p.day, kg: p.avg, trend: false })),
    ...(last && projectedKg != null && wedding > last.day ? [{ day: wedding, kg: projectedKg, trend: true }] : []),
  ];

  const read = (e: PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    if (r.width <= 0 || !seen.length) return;
    const sx = ((e.clientX - r.left) / r.width) * W;
    const prog = paceProgressAt(sx, W, rtl);
    const lastProg = last ? journeyX(last.day, start, wedding) : 1;
    // Past the last weigh-in, read the dashed trend line instead.
    if (last && projectedKg != null && prog > lastProg + 4 / (W - 18)) {
      const total = Math.max(1, daysBetween(last.day, wedding));
      const f = Math.min(1, Math.max(0, (prog - lastProg) / Math.max(0.001, 1 - lastProg)));
      const day = addDays(last.day, Math.round(f * total));
      setPick({ day, kg: last.avg + (projectedKg - last.avg) * (daysBetween(last.day, day) / total), trend: true });
      return;
    }
    let best = seen[0];
    for (const p of seen) {
      if (Math.abs(journeyX(p.day, start, wedding) - prog) < Math.abs(journeyX(best.day, start, wedding) - prog)) best = p;
    }
    setPick({ day: best.day, kg: best.avg, trend: false });
  };

  return (
    <div className="mt-3">
      <p className="pace-read tabular flex min-h-5 items-center gap-1.5 text-[0.75rem] text-ink-3" aria-live="polite">
        {pick ? (
          <>
            <span className="font-semibold text-ink">{formatDay(pick.day, { day: "numeric", month: "short" })}</span>
            <span>·</span>
            <span className="font-bold text-ink">{pick.kg.toFixed(1)}</span> {t("unit.kg")}
            <span className="text-ink-3">{pick.trend ? t("pace.trend") : t("chart.avgShort")}</span>
          </>
        ) : (
          <span className="ms-auto">{t("chart.touch")}</span>
        )}
      </p>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="pace-chart block w-full touch-pan-y select-none"
        role="img"
        aria-label={t("pace.title")}
        tabIndex={stops.length > 0 ? 0 : undefined}
        onBlur={() => setPick(null)}
        onKeyDown={(e) => {
          if (!stops.length) return;
          if (e.key === "Escape") {
            if (pick) { e.preventDefault(); setPick(null); }
            return;
          }
          if (e.key === "Home") {
            e.preventDefault();
            vibrate("tick");
            setPick(stops[0]);
            return;
          }
          if (e.key === "End") {
            e.preventDefault();
            vibrate("tick");
            setPick(stops[stops.length - 1]);
            return;
          }
          if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
          e.preventDefault();
          const delta = (e.key === "ArrowRight" ? 1 : -1) * (rtl ? -1 : 1);
          const cur = pick ? stops.findIndex((s) => s.day === pick.day && s.trend === pick.trend) : -1;
          const nextIdx = cur < 0 ? (delta < 0 ? stops.length - 1 : 0) : Math.min(stops.length - 1, Math.max(0, cur + delta));
          vibrate("tick");
          setPick(stops[nextIdx]);
        }}
        onPointerDown={read}
        onPointerMove={(e) => (e.pointerType === "mouse" || e.buttons) && read(e)}
        onPointerLeave={() => setPick(null)}
        onPointerCancel={() => setPick(null)}
      >
        <line x1={x(start)} y1={y(startKg)} x2={x(wedding)} y2={y(goalKg)} stroke="var(--ring-off)" strokeWidth="2" strokeDasharray="4 5" strokeLinecap="round" />
        {seen.length > 1 && <polyline points={line} fill="none" stroke={hue} strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" />}
        {last && projectedKg != null && (
          <line x1={x(last.day)} y1={y(last.avg)} x2={x(wedding)} y2={y(projectedKg)} stroke={hue} strokeWidth="2.4" strokeDasharray="2 5" strokeLinecap="round" opacity="0.7" />
        )}
        {last && <circle cx={x(last.day)} cy={y(last.avg)} r="4.5" fill={hue} stroke="var(--card)" strokeWidth="2" />}
        <circle cx={x(wedding)} cy={y(goalKg)} r="5" fill="var(--card)" stroke="var(--gold)" strokeWidth="2.5" />
        {pick && (
          <g pointerEvents="none">
            <line x1={x(pick.day)} x2={x(pick.day)} y1={2} y2={H - 2} stroke="var(--ink-3)" strokeWidth="1" />
            <circle cx={x(pick.day)} cy={y(pick.kg)} r="5" fill={pick.trend ? "var(--card)" : hue} stroke={hue} strokeWidth="2.4" />
          </g>
        )}
      </svg>
    </div>
  );
}

/** "Am I on pace for the wedding?": a verdict, where the weight trend lands on the day, and two steadiness bars. */
export function PaceCard({ pace, points, startKg, start, wedding }: { pace: Pace; points: Point[]; startKg: number; start: Day; wedding: Day }) {
  const { t } = useI18n();
  const hue = VERDICT_HUE[pace.verdict];
  const w = pace.weight;
  const rows = [
    pace.sleep && { key: "sleep", icon: "moon" as const, label: t("pace.sleep"), ...pace.sleep },
    pace.habits && { key: "habits", icon: "check" as const, label: t("pace.habits"), ...pace.habits },
  ].filter((r): r is NonNullable<typeof r> => Boolean(r));
  return (
    <section className="card pace st-paper p-5" data-paper aria-label={t("pace.title")} style={{ "--hue": hue } as CSSProperties}>
      <div className="flex items-center gap-3">
        <span className="pace-saqr shrink-0" aria-hidden>
          <Falcon mood={VERDICT_MOOD[pace.verdict]} size={50} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[0.8125rem] font-semibold text-ink-3">{t("pace.title")}</p>
          <p className="pace-verdict text-[1.25rem] font-extrabold leading-tight">{t(`pace.v.${pace.verdict}` as Key)}</p>
        </div>
      </div>

      {w && (
        <div className="mt-4">
          <div className="flex items-end justify-between gap-3">
            <div>
              <p className="text-[0.75rem] font-semibold text-ink-3">{t(w.projectedKg != null ? "pace.onDay" : "pace.now")}</p>
              <p className="figure tabular text-[1.75rem] font-extrabold leading-none text-ink">
                {w.projectedKg != null && !w.reached ? "≈ " : ""}
                {(w.projectedKg ?? w.currentKg).toFixed(1)}
                <span className="text-[0.9375rem] text-ink-3"> {t("unit.kg")}</span>
              </p>
            </div>
            <p className="pace-goal tabular rounded-full px-3 py-1 text-[0.8125rem] font-bold">
              {w.goalOn && !w.reached ? t("pace.goalBy", { date: formatDay(w.goalOn, { day: "numeric", month: "short" }) }) : t("pace.goal", { n: w.goalKg.toFixed(1) })}
            </p>
          </div>
          <PaceChart points={points} startKg={startKg} goalKg={w.goalKg} projectedKg={w.projectedKg} start={start} wedding={wedding} hue={hue} />
        </div>
      )}

      {rows.length > 0 && (
        <div className="mt-4 space-y-3">
          {rows.map((r) => (
            <div key={r.key} className="flex items-center gap-3" style={{ "--hue": LEVEL_HUE[r.level] } as CSSProperties}>
              <span className="ico ico-soft size-9">
                <Icon name={r.icon} className="size-[18px]" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="mb-1 flex items-baseline justify-between gap-2">
                  <span className="text-[0.875rem] font-semibold text-ink">{r.label}</span>
                  <span className="figure tabular text-[0.8125rem] font-bold text-ink-2">{Math.round(r.frac * 100)}%</span>
                </div>
                <div className="bar" style={{ "--bar": LEVEL_HUE[r.level] } as CSSProperties}>
                  <i style={{ "--v": String(Math.max(r.frac, 0.02)) } as CSSProperties} />
                </div>
              </div>
            </div>
          ))}
          <p className="text-[0.75rem] text-ink-3">{t("pace.span")}</p>
        </div>
      )}
    </section>
  );
}
