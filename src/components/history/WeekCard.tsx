"use client";

import { addDays, formatDay } from "@/lib/dates";
import { MOODS, moodLabel, type WeekStats } from "@/lib/insights";
import { useI18n } from "@/lib/useI18n";
import { Card, CardTitle } from "../ui";

const pct = (s: WeekStats) => (s.habitsPossible ? Math.round((s.habitsDone / s.habitsPossible) * 100) : null);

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
      <div className="flex items-end gap-3">
        <p className="figure text-5xl font-bold">{now ?? 0}%</p>
        <p className="tabular pb-1.5 text-ink-2">
          {t("week.habits", { done: week.habitsDone, n: week.habitsPossible })}
        </p>
      </div>
      <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-sunken" aria-hidden>
        <div className="journey-fill h-full rounded-full" style={{ width: `${now ?? 0}%` }} />
      </div>
      {compare && <p className="mt-1 text-[15px] text-ink-2">{compare}</p>}
      <dl className="tabular mt-4 grid grid-cols-2 gap-2">
        <Tile label={t("week.water")} value={week.waterDays ? t("week.waterVal", { hit: week.waterGoalDays, n: week.waterDays }) : t("week.dash")} />
        <Tile
          label={t("week.mood")}
          value={week.moodAvg == null ? t("week.dash") : `${MOODS[Math.round(week.moodAvg) - 1].emoji} ${moodLabel(week.moodAvg, lang)}`}
        />
        <Tile label={t("week.sleep")} value={week.sleepAvg == null ? t("week.dash") : t("week.sleepVal", { n: week.sleepAvg.toFixed(1) })} />
        <Tile label={t("week.meals")} value={week.mealsLogged ? t("week.mealsVal", { h: week.healthyMeals, n: week.mealsLogged }) : t("week.dash")} />
        <Tile label={t("week.workouts")} value={week.workouts ? t(week.workouts === 1 ? "week.workoutVal" : "week.workoutVals", { n: week.workouts }) : t("week.dash")} />
        <Tile
          label={t(measureDelta(week.weightAvg, last.weightAvg) ? "week.weightVs" : "week.weight")}
          value={measureDelta(week.weightAvg, last.weightAvg, t("unit.kg")) ?? (week.weightAvg ? `${week.weightAvg.toFixed(1)} ${t("unit.kg")}` : t("week.dash"))}
        />
        {(week.waistAvg != null || last.waistAvg != null) && (
          <Tile
            label={t(measureDelta(week.waistAvg, last.waistAvg) ? "week.waistVs" : "week.waist")}
            value={measureDelta(week.waistAvg, last.waistAvg, t("unit.cm")) ?? (week.waistAvg != null ? `${week.waistAvg.toFixed(1)} ${t("unit.cm")}` : t("week.dash"))}
          />
        )}
      </dl>
    </Card>
  );
}

/** Week-average vs week-average: kinder (and truer) than comparing two random mornings. */
function measureDelta(now: number | null, before: number | null, unit?: string): string | null {
  if (now == null || before == null) return null;
  const d = now - before;
  const body = Math.abs(d) < 0.05 ? "± 0.0" : `${d < 0 ? "\u2212" : "+"}${Math.abs(d).toFixed(1)}`;
  return unit ? `${body} ${unit}` : body;
}

function Tile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-sunken px-3 py-2.5">
      <dd dir={/^[±+\u2212]/.test(value) ? "ltr" : undefined} className={`text-lg font-bold ${value === "—" ? "text-ink-3" : ""}`}>
        {value}
      </dd>
      <dt className="text-xs text-ink-2">{label}</dt>
    </div>
  );
}
