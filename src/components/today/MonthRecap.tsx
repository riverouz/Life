"use client";

import { useMemo, useState } from "react";
import { addDays, formatDay, type Day } from "@/lib/dates";
import { useCheckins, useSets, useWeights } from "@/lib/hooks";
import { lastMonth, weekReport } from "@/lib/report";
import { workoutDays } from "@/lib/workouts";
import { useI18n } from "@/lib/useI18n";
import { Falcon } from "../mascot/Falcon";
import { Card } from "../ui";

/** In the first three days of a month: last month, in one look. Hidden when there's nothing to show. */
export function MonthRecapCard({ today }: { today: Day }) {
  const { t } = useI18n();
  const checkins = useCheckins();
  const weights = useWeights();
  const sets = useSets();
  const span = useMemo(() => lastMonth(today), [today]);
  const [gone, setGone] = useState(false);
  const r = useMemo(() => {
    if (!span || !checkins || !weights || !sets) return null;
    return weekReport({
      start: span.start,
      length: span.length,
      sleep: checkins.sleep,
      moods: checkins.moods,
      water: checkins.water,
      weights,
      workoutDays: workoutDays(sets),
      cravingsWon: 0,
      journalCount: 0,
    });
  }, [span, checkins, weights, sets]);
  if (!span || !r || gone) return null;
  if (r.weightDelta == null && r.sleepAvg == null && r.workouts === 0 && r.waterDays === 0) return null;
  const key = `life-recap-${span.key}`;
  if (typeof window !== "undefined" && localStorage.getItem(key) === "1") return null;
  const hide = () => {
    try {
      localStorage.setItem(key, "1");
    } catch {}
    setGone(true);
  };

  const month = formatDay(span.start, { month: "long" });
  const lost = r.weightDelta != null && r.weightDelta < 0;
  const stats: [string, string, string][] = [
    ["⚖️", t("report.weight"), r.weightDelta != null ? t("report.weightVal", { n: (r.weightDelta > 0 ? "+" : "") + r.weightDelta }) : "–"],
    ["🏋️", t("report.workouts"), String(r.workouts)],
    ["💧", t("report.water"), t("recap.days", { n: r.waterDays })],
    ["😴", t("report.sleep"), r.sleepAvg != null ? t("recap.hours", { n: r.sleepAvg }) : "–"],
  ];

  return (
    <Card className="monthago-card animate-rise">
      <div className="flex items-start gap-3">
        <Falcon mood={lost ? "proud" : "happy"} size={56} />
        <div className="min-w-0 flex-1">
          <p className="text-[0.75rem] font-bold tracking-wide text-gold uppercase">{t("recap.kicker", { month })}</p>
          <p className="mt-1 text-[1rem] leading-snug font-bold">
            {lost ? t("recap.lost", { n: Math.abs(r.weightDelta!), month }) : t("recap.fresh", { month: formatDay(addDays(span.start, span.length), { month: "long" }) })}
          </p>
        </div>
        <button type="button" onClick={hide} aria-label={t("close.aria")} className="press -me-1 -mt-1 grid size-9 shrink-0 place-items-center rounded-full text-ink-3">
          ✕
        </button>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2">
        {stats.map(([e, label, val]) => (
          <div key={label} className="rounded-2xl bg-sunken p-3">
            <p className="text-[0.7812rem] font-semibold text-ink-3"><span aria-hidden>{e}</span> {label}</p>
            <p className="figure tabular mt-0.5 text-xl font-extrabold">{val}</p>
          </div>
        ))}
      </div>
    </Card>
  );
}
