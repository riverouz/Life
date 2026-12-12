"use client";

import type { CSSProperties } from "react";
import type { WeekStats } from "@/lib/insights";
import { useI18n } from "@/lib/useI18n";
import type { Key } from "@/lib/i18n";
import { CountUp } from "../cinema/CountUp";
import { Icon, type IconName } from "../Icon";
import { SegRing } from "../SegRing";

export interface StatRow {
  key: string;
  icon: IconName;
  hue: string;
  label: string;
  value: string;
  frac: number;
}

/** This week's rows for the stats card. Pure, so it can be tested. */
export function statRows(week: WeekStats, workoutGoal: number, tt: (k: Key, v?: Record<string, string | number>) => string): StatRow[] {
  const clamp = (n: number) => (Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : 0);
  return [
    { key: "habits", icon: "check", hue: "var(--accent)", label: tt("clean.habits"), value: tt("clean.of", { n: week.habitsDone, total: week.habitsPossible }), frac: clamp(week.habitsPossible ? week.habitsDone / week.habitsPossible : 0) },
    { key: "water", icon: "drop", hue: "var(--c-water)", label: tt("clean.water"), value: tt("clean.daysOf", { n: week.waterGoalDays, total: week.waterDays }), frac: clamp(week.waterDays ? week.waterGoalDays / week.waterDays : 0) },
    { key: "sleep", icon: "moon", hue: "var(--c-sleep)", label: tt("clean.sleep"), value: week.sleepAvg == null ? "—" : tt("clean.avgSleep", { n: week.sleepAvg.toFixed(1) }), frac: clamp((week.sleepAvg ?? 0) / 8) },
    { key: "gym", icon: "dumbbell", hue: "var(--c-move)", label: tt("clean.gym"), value: tt("clean.of", { n: week.workouts, total: workoutGoal }), frac: clamp(workoutGoal ? week.workouts / workoutGoal : 0) },
  ];
}

/** The week at a glance: one segmented ring and a bar for each area, like a storage screen. */
export function StatsCard({ week, workoutGoal }: { week: WeekStats; workoutGoal: number }) {
  const { t } = useI18n();
  const rows = statRows(week, workoutGoal, t);
  const score = rows.reduce((s, r) => s + r.frac, 0) / rows.length;
  const pct = Math.round(score * 100);
  return (
    <section className="card p-5" aria-label={t("clean.week")}>
      <div className="flex items-center gap-5">
        <SegRing value={score} size={150} thickness={13} segments={28} parts={rows.map((r) => ({ value: r.frac / rows.length, hue: r.hue }))} label={`${pct}%`}>
          <span className="figure tabular text-[2.125rem] leading-none font-extrabold text-ink">
            <CountUp value={pct} />
            <span className="text-[1.0625rem] text-ink-3">%</span>
          </span>
          <span className="mt-1 text-[0.6875rem] font-semibold text-ink-3">{t("clean.week")}</span>
        </SegRing>
        <ul className="min-w-0 flex-1 space-y-2.5">
          {rows.map((r) => (
            <li key={r.key} className="flex items-center gap-2">
              <i className="size-2.5 shrink-0 rounded-full" style={{ background: r.hue }} />
              <span className="truncate text-[0.8125rem] text-ink-2">{r.label}</span>
              <span className="figure tabular ms-auto text-[0.8125rem] font-bold text-ink">{Math.round(r.frac * 100)}%</span>
            </li>
          ))}
        </ul>
      </div>
      <div className="mt-5 space-y-4">
        {rows.map((r) => (
          <div key={r.key} className="flex items-center gap-3" style={{ "--hue": r.hue } as CSSProperties}>
            <span className="ico ico-soft size-10">
              <Icon name={r.icon} className="size-5" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="mb-1.5 flex items-baseline justify-between gap-2">
                <span className="text-[0.9375rem] font-semibold text-ink">{r.label}</span>
                <span className="text-[0.75rem] text-ink-3 tabular">{r.value}</span>
              </div>
              <div className="bar" style={{ "--bar": r.hue } as CSSProperties}>
                <i style={{ "--v": String(Math.max(r.frac, 0.01)) } as CSSProperties} />
              </div>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
