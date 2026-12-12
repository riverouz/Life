"use client";

import type { CSSProperties } from "react";
import { formatDay, type Day } from "@/lib/dates";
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

/** The weight story on one small line: the plan to the goal, the 7-day average so far, the trend carried to the day. */
function PaceChart({ points, startKg, goalKg, projectedKg, start, wedding, hue }: { points: Point[]; startKg: number; goalKg: number; projectedKg: number | null; start: Day; wedding: Day; hue: string }) {
  const W = 300;
  const H = 74;
  const seen = points.filter((p) => p.day >= start);
  const kgs = [startKg, goalKg, ...seen.map((p) => p.avg), ...(projectedKg != null ? [projectedKg] : [])];
  const top = Math.max(...kgs) + 0.5;
  const bottom = Math.min(...kgs) - 0.5;
  const x = (d: Day) => 6 + journeyX(d, start, wedding) * (W - 18);
  const y = (kg: number) => 8 + ((top - kg) / Math.max(0.1, top - bottom)) * (H - 16);
  const line = seen.map((p) => `${x(p.day).toFixed(1)},${y(p.avg).toFixed(1)}`).join(" ");
  const last = seen.at(-1);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="pace-chart mt-3 block w-full" aria-hidden>
      <line x1={x(start)} y1={y(startKg)} x2={x(wedding)} y2={y(goalKg)} stroke="var(--ring-off)" strokeWidth="2" strokeDasharray="4 5" strokeLinecap="round" />
      {seen.length > 1 && <polyline points={line} fill="none" stroke={hue} strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" />}
      {last && projectedKg != null && (
        <line x1={x(last.day)} y1={y(last.avg)} x2={x(wedding)} y2={y(projectedKg)} stroke={hue} strokeWidth="2.4" strokeDasharray="2 5" strokeLinecap="round" opacity="0.7" />
      )}
      {last && <circle cx={x(last.day)} cy={y(last.avg)} r="4.5" fill={hue} stroke="var(--card)" strokeWidth="2" />}
      <circle cx={x(wedding)} cy={y(goalKg)} r="5" fill="var(--card)" stroke="var(--gold)" strokeWidth="2.5" />
    </svg>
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
    <section className="card pace p-5" aria-label={t("pace.title")} style={{ "--hue": hue } as CSSProperties}>
      <div className="flex items-center gap-3">
        <span className="pace-saqr shrink-0" aria-hidden>
          <Falcon mood={VERDICT_MOOD[pace.verdict]} size={50} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[13px] font-semibold text-ink-3">{t("pace.title")}</p>
          <p className="pace-verdict text-[20px] font-extrabold leading-tight">{t(`pace.v.${pace.verdict}` as Key)}</p>
        </div>
      </div>

      {w && (
        <div className="mt-4">
          <div className="flex items-end justify-between gap-3">
            <div>
              <p className="text-[12px] font-semibold text-ink-3">{t(w.projectedKg != null ? "pace.onDay" : "pace.now")}</p>
              <p className="figure tabular text-[28px] font-extrabold leading-none text-ink">
                {w.projectedKg != null && !w.reached ? "≈ " : ""}
                {(w.projectedKg ?? w.currentKg).toFixed(1)}
                <span className="text-[15px] text-ink-3"> {t("unit.kg")}</span>
              </p>
            </div>
            <p className="pace-goal tabular rounded-full px-3 py-1 text-[13px] font-bold">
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
                  <span className="text-[14px] font-semibold text-ink">{r.label}</span>
                  <span className="figure tabular text-[13px] font-bold text-ink-2">{Math.round(r.frac * 100)}%</span>
                </div>
                <div className="bar" style={{ "--bar": LEVEL_HUE[r.level] } as CSSProperties}>
                  <i style={{ "--v": String(Math.max(r.frac, 0.02)) } as CSSProperties} />
                </div>
              </div>
            </div>
          ))}
          <p className="text-[12px] text-ink-3">{t("pace.span")}</p>
        </div>
      )}
    </section>
  );
}
