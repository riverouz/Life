"use client";

import type { CSSProperties } from "react";
import type { WeekStats } from "@/lib/insights";
import { usePrefs } from "@/lib/hooks";
import { Falcon } from "../mascot/Falcon";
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
export function statRows(week: WeekStats, workoutGoal: number, tt: (k: Key, v?: Record<string, string | number>) => string, sleepGoal = 8): StatRow[] {
  const clamp = (n: number) => (Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : 0);
  const sleepDenom = Math.max(4, sleepGoal || 8);
  return [
    { key: "habits", icon: "check", hue: "var(--accent)", label: tt("clean.habits"), value: tt("clean.of", { n: week.habitsDone, total: week.habitsPossible }), frac: clamp(week.habitsPossible ? week.habitsDone / week.habitsPossible : 0) },
    { key: "water", icon: "drop", hue: "var(--c-water)", label: tt("clean.water"), value: week.waterDays ? tt("clean.daysOf", { n: week.waterGoalDays, total: week.waterDays }) : "—", frac: clamp(week.waterDays ? week.waterGoalDays / week.waterDays : 0) },
    { key: "sleep", icon: "moon", hue: "var(--c-sleep)", label: tt("clean.sleep"), value: week.sleepAvg == null ? "—" : tt("clean.avgSleep", { n: week.sleepAvg.toFixed(1) }), frac: clamp((week.sleepAvg ?? 0) / sleepDenom) },
    { key: "gym", icon: "dumbbell", hue: "var(--c-move)", label: tt("clean.gym"), value: tt("clean.of", { n: week.workouts, total: workoutGoal }), frac: clamp(workoutGoal ? week.workouts / workoutGoal : 0) },
  ];
}

/** One number for a week: the average of its four bars, 0 to 100. */
export function weekScore(week: WeekStats, workoutGoal: number, tt: (k: Key, v?: Record<string, string | number>) => string, sleepGoal = 8): number {
  const rows = statRows(week, workoutGoal, tt, sleepGoal);
  return Math.round((rows.reduce((s, r) => s + r.frac, 0) / rows.length) * 100);
}

/** The week at a glance: one segmented ring and a bar for each area, like a storage screen. */
export function StatsCard({ week, last, early = false, workoutGoal }: { week: WeekStats; last?: WeekStats; early?: boolean; workoutGoal: number }) {
  const { t } = useI18n();
  const sleepGoal = usePrefs().goals.sleep || 8;
  const rows = statRows(week, workoutGoal, t, sleepGoal);
  const score = rows.reduce((s, r) => s + r.frac, 0) / rows.length;
  const pct = Math.round(score * 100);
  const before = last && last.habitsPossible > 0 ? weekScore(last, workoutGoal, t, sleepGoal) : null;
  // Early in the week a part-week against a whole one says little, so no arrow yet.
  const diff = before == null || early ? 0 : pct - before;
  return (
    <section className="card st-paper p-5" data-paper aria-label={t("clean.week")}>
      <div className="flex items-center gap-5">
        <SegRing value={score} size={150} thickness={13} segments={28} parts={rows.map((r) => ({ value: r.frac / rows.length, hue: r.hue }))} label={`${pct}%`}>
          <span className="figure tabular text-[2.125rem] leading-none font-extrabold text-ink">
            <CountUp value={pct} />
            <span className="text-[1.0625rem] text-ink-3">%</span>
          </span>
        </SegRing>
        <div className="min-w-0 flex-1">
          <p className="text-[1.0625rem] font-bold text-ink">{t("clean.week")}</p>
          {week.habitsPossible > 0 ? (
            <p className="mt-1 text-[0.8125rem] text-ink-2">{t("stats.ticks", { n: week.habitsDone, total: week.habitsPossible })}</p>
          ) : (
            <p className="mt-1.5 flex items-center gap-2 text-[0.8125rem] text-ink-2">
              <span className="shrink-0" aria-hidden><Falcon mood="happy" size={30} /></span>
              <span>{t("stats.fresh")}</span>
            </p>
          )}
          {before != null && (
            <p className="mt-3 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[0.75rem] font-semibold"
              style={{ background: "color-mix(in srgb, var(--hue) 14%, transparent)", color: "var(--hue)", "--hue": diff > 0 ? "var(--c-food)" : diff < 0 ? "var(--warm)" : "var(--ink-3)" } as CSSProperties}>
              {(diff !== 0 || !early) && <span aria-hidden>{diff > 0 ? "▲" : diff < 0 ? "▼" : "●"}</span>}
              {t("stats.lastWeek", { n: before })}
            </p>
          )}
        </div>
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
