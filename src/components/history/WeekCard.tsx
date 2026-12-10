"use client";

import { addDays, formatDay } from "@/lib/dates";
import { MOODS, moodLabel, type WeekStats } from "@/lib/insights";
import { useI18n } from "@/lib/useI18n";
import { Card, CardTitle } from "../ui";

const pct = (s: WeekStats) => (s.habitsPossible ? Math.round((s.habitsDone / s.habitsPossible) * 100) : null);

export function WeekCard({ week, last, fresh = false }: { week: WeekStats; last: WeekStats; fresh?: boolean }) {
  const { lang, t } = useI18n();
  const now = pct(week);
  const before = pct(last);

  let compare: string | null = null;
  if (now != null && before != null && last.habitsPossible > 0) {
    if (now > before) compare = t("week.up", { n: before });
    else if (now === before) compare = t("week.same", { n: before });
    else compare = t("week.fresh", { n: before });
  }

  return (
    <Card>
      <CardTitle
        right={
          <span className="text-sm text-ink-3">
            {formatDay(week.from, { day: "numeric", month: "short" })} – {formatDay(addDays(week.from, 6), { day: "numeric", month: "short" })}
          </span>
        }
      >
        {t("week.title")}
      </CardTitle>
      {fresh ? (
        <p className="text-[17px] font-semibold">{t("week.started")}</p>
      ) : (
        <>
          <p className="text-[17px] font-semibold">{t("week.habits", { done: week.habitsDone, n: week.habitsPossible })}</p>
          <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-sunken" aria-hidden>
            <div className="journey-fill h-full rounded-full" style={{ width: `${now ?? 0}%` }} />
          </div>
          {compare && <p className="mt-1 text-[15px] text-ink-2">{compare}</p>}
        </>
      )}
      <dl className="tabular mt-4 grid grid-cols-2 gap-2">
        <Tile label={t("week.water")} value={week.waterDays ? t("week.waterVal", { hit: week.waterGoalDays, n: week.waterDays }) : t("week.dash")} />
        <Tile
          label={t("week.mood")}
          value={week.moodAvg == null ? t("week.dash") : `${MOODS[Math.round(week.moodAvg) - 1].emoji} ${moodLabel(week.moodAvg, lang)}`}
        />
        <Tile label={t("week.sleep")} value={week.sleepAvg == null ? t("week.dash") : t("week.sleepVal", { n: week.sleepAvg.toFixed(1) })} />
        <Tile label={t("week.meals")} value={week.mealsLogged ? t("week.mealsVal", { h: week.healthyMeals, n: week.mealsLogged }) : t("week.dash")} />
        <Tile label={t("week.workouts")} value={week.workouts ? t(week.workouts === 1 ? "week.workoutVal" : "week.workoutVals", { n: week.workouts }) : t("week.dash")} />
        <Tile label={t(weightDelta(week, last) != null ? "week.weightVs" : "week.weight")} value={weightText(week, last, t)} />
      </dl>
    </Card>
  );
}

/** Week-average vs week-average. Null when there is no pair to compare. */
function weightDelta(week: WeekStats, last: WeekStats): number | null {
  if (week.weightAvg == null || last.weightAvg == null) return null;
  return week.weightAvg - last.weightAvg;
}

function weightText(week: WeekStats, last: WeekStats, tr: (key: "week.sameKg" | "week.delta" | "week.dash" | "week.kg", vars?: { sign?: string; n?: string }) => string): string {
  const d = weightDelta(week, last);
  if (d == null) return week.weightAvg != null ? tr("week.kg", { n: week.weightAvg.toFixed(1) }) : tr("week.dash");
  if (Math.abs(d) < 0.05) return tr("week.sameKg");
  return tr("week.delta", { sign: d < 0 ? "−" : "+", n: Math.abs(d).toFixed(1) });
}

function Tile({ label, value }: { label: string; value: string }) {
  return (
    <div className="stat-tile">
      <dd className={`text-lg font-bold ${value === "—" ? "text-ink-3" : ""}`}>{value}</dd>
      <dt className="text-xs text-ink-2">{label}</dt>
    </div>
  );
}
