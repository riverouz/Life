"use client";

import { addDays, formatDay } from "@/lib/dates";
import { MOODS, moodLabel, type WeekStats } from "@/lib/insights";
import { useI18n } from "@/lib/useI18n";
import { Card, CardTitle } from "../ui";

const pct = (s: WeekStats) => (s.habitsPossible > 0 ? Math.min(100, Math.max(0, Math.round((s.habitsDone / s.habitsPossible) * 100))) : null);

export function WeekCard({ week, last }: { week: WeekStats; last: WeekStats }) {
  const { lang, t } = useI18n();
  const now = pct(week);
  const before = pct(last);

  let compare: string | null = null;
  if (now != null && before != null && last.habitsPossible > 0) {
    if (now > before) compare = t("week.up", { n: before });
    else if (now === before) compare = t("week.same", { n: before });
    else compare = t("week.fresh", { n: before });
  }
  const moodIdx = week.moodAvg != null && Number.isFinite(week.moodAvg) ? Math.min(4, Math.max(0, Math.round(week.moodAvg) - 1)) : null;

  return (
    <Card className="st-paper" data-paper>
      <CardTitle
        right={
          <span className="text-sm text-ink-3">
            {formatDay(week.from, { day: "numeric", month: "short" })} – {formatDay(addDays(week.from, 6), { day: "numeric", month: "short" })}
          </span>
        }
      >
        {t("week.title")}
      </CardTitle>
      <div className="flex items-end gap-3">
        <p className="figure text-5xl font-bold">{now ?? 0}%</p>
        <p className="tabular pb-1.5 text-ink-2">
          {t("week.habits", { done: week.habitsDone, n: week.habitsPossible })}
        </p>
      </div>
      <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-sunken" role="progressbar" aria-label={t("week.title")} aria-valuenow={now ?? 0} aria-valuemin={0} aria-valuemax={100}>
        <div className="journey-fill h-full rounded-full" style={{ width: `${now ?? 0}%` }} />
      </div>
      {compare && <p className="mt-1 text-[0.9375rem] text-ink-2">{compare}</p>}
      <dl className="tabular mt-4 grid grid-cols-2 gap-2">
        <Tile label={t("week.water")} value={week.waterDays ? t("week.waterVal", { hit: week.waterGoalDays, n: week.waterDays }) : t("week.dash")} />
        <Tile
          label={t("week.mood")}
          value={moodIdx == null || week.moodAvg == null ? t("week.dash") : `${MOODS[moodIdx].emoji} ${moodLabel(week.moodAvg, lang)}`}
        />
        <Tile label={t("week.sleep")} value={week.sleepAvg == null ? t("week.dash") : t("week.sleepVal", { n: week.sleepAvg.toFixed(1) })} />
        <Tile label={t("week.meals")} value={week.mealsLogged ? t("week.mealsVal", { h: week.healthyMeals, n: week.mealsLogged }) : t("week.dash")} />
        <Tile label={t("week.workouts")} value={week.workouts ? t(week.workouts === 1 ? "week.workoutVal" : "week.workoutVals", { n: week.workouts }) : t("week.dash")} />
        <Tile label={t(weightDelta(week, last, t("unit.kg")) ? "week.weightVs" : "week.weight")} value={weightDelta(week, last, t("unit.kg")) ?? (week.weightAvg ? `${week.weightAvg.toFixed(1)} ${t("unit.kg")}` : t("week.dash"))} />
      </dl>
    </Card>
  );
}

/** Week-average vs week-average: kinder (and truer) than comparing two random mornings. */
function weightDelta(week: WeekStats, last: WeekStats, unit: string): string | null {
  if (week.weightAvg == null || last.weightAvg == null) return null;
  const d = week.weightAvg - last.weightAvg;
  if (Math.abs(d) < 0.05) return `± 0.0 ${unit}`;
  return `${d < 0 ? "\u2212" : "+"}${Math.abs(d).toFixed(1)} ${unit}`;
}

function Tile({ label, value }: { label: string; value: string }) {
  return (
    <div className="stat-tile">
      <dd className={`text-lg font-bold ${value === "—" ? "text-ink-3" : ""}`}><bdi>{value}</bdi></dd>
      <dt className="text-xs text-ink-2">{label}</dt>
    </div>
  );
}
