"use client";

import { useState } from "react";
import { addDays, formatDay, type Day } from "@/lib/dates";
import type { WaistLog } from "@/lib/db";
import { useSettings, useToday, useWaists, useWeights } from "@/lib/hooks";
import { Icon } from "../Icon";
import { useI18n } from "@/lib/useI18n";
import { Button, Card, CardTitle, PageHeader, Skeleton } from "../ui";
import { WaistSheet } from "../WaistSheet";
import { WeightSheet } from "../WeightSheet";
import { pointsFromValues, projectWeight, withAverage } from "@/lib/weightTrend";
import { WeightChart } from "./WeightChart";

const RANGES = [
  { id: "1m", label: "wt.1m", days: 30 },
  { id: "3m", label: "wt.3m", days: 91 },
  { id: "all", label: "wt.all", days: Infinity },
] as const;

const WAIST_START = 90;

/** Keeps "−5.0 cm" from flipping to "5.0-" when the page is Arabic. */
function Signed({ n, unit }: { n: number; unit: string }) {
  const sign = n <= 0 ? "−" : "+";
  return (
    <span dir="ltr" className="tabular">
      {sign}
      {Math.abs(n).toFixed(1)} {unit}
    </span>
  );
}

export function WeightScreen() {
  const { t } = useI18n();
  const today = useToday();
  const settings = useSettings();
  const weights = useWeights();
  const waists = useWaists();
  const [range, setRange] = useState<(typeof RANGES)[number]["id"]>("3m");
  const [showAll, setShowAll] = useState(false);
  const [editing, setEditing] = useState<{ day: Day; kg: number; existing: boolean } | null>(null);

  if (!today || !settings || !weights || !waists) {
    return (
      <div className="space-y-4 pt-6" aria-busy>
        <Skeleton className="h-12 w-1/2" />
        <Skeleton className="h-32" />
        <Skeleton className="h-64" />
      </div>
    );
  }

  const all = withAverage(weights);
  const days = RANGES.find((r) => r.id === range)!.days;
  const from = Number.isFinite(days) ? addDays(today, -days) : "0000-00-00";
  const shown = all.filter((p) => p.day >= from);
  const latest = all.at(-1);
  const change = latest ? latest.kg - settings.startWeightKg : 0;
  const toGoal = latest && settings.goalWeightKg != null ? latest.kg - settings.goalWeightKg : null;
  const bmi = latest ? latest.kg / (settings.heightCm / 100) ** 2 : null;
  const todayLog = weights.find((w) => w.day === today);
  // Floor: the goal, or a healthy BMI of 22 if no goal is set.
  const floorKg = settings.goalWeightKg ?? 22 * (settings.heightCm / 100) ** 2;
  const projection = projectWeight(all, today, settings.weddingDate, floorKg);
  const latestShown = shown.at(-1);

  return (
    <div className="stage space-y-4">
      <PageHeader title={t("wt.title")} sub={t("wt.sub")} />

      <Card>
        {latest ? (
          <>
            <p className="figure text-5xl font-bold">
              {latest.kg.toFixed(1)}
              <span className="text-2xl text-ink-2"> {t("unit.kg")}</span>
            </p>
            <div className="tabular mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[15px] text-ink-2">
              <span className={change < 0 ? "font-semibold text-accent" : ""}>
                <Signed n={change} unit={t("unit.kg")} /> {t("wt.since")}
              </span>
              {toGoal != null && <span>{toGoal > 0 ? t("wt.toGoal", { n: toGoal.toFixed(1) }) : t("wt.goalHit")}</span>}
              {bmi && <span>{t("wt.bmi", { n: bmi.toFixed(1) })}</span>}
            </div>
            {projection && (
              <p className="tabular mt-3 rounded-2xl bg-accent-soft px-3 py-2.5 text-[15px]">
                {t("wt.pace", { n: Math.abs(projection.perWeek).toFixed(1) })}{" "}
                {projection.reachesFloorOn
                  ? t("wt.reach", {
                      kg: projection.projected.toFixed(0),
                      date: formatDay(projection.reachesFloorOn, { month: "long", year: "numeric" }),
                    })
                  : t("wt.by", {
                      kg: projection.projected.toFixed(0),
                      date: formatDay(settings.weddingDate, { day: "numeric", month: "long" }),
                    })}{" "}
                {t("wt.guess")}
              </p>
            )}
          </>
        ) : (
          <p className="text-ink-2">{t("wt.none")}</p>
        )}
        <Button
          className="mt-4 w-full text-lg"
          onClick={() => setEditing({ day: today, kg: todayLog?.weightKg ?? latest?.kg ?? settings.startWeightKg, existing: !!todayLog })}
        >
          <Icon name="plus" /> {todayLog ? t("wt.update") : t("wt.log")}
        </Button>
      </Card>

      <WaistCard today={today} logs={waists} />

      {all.length > 0 && (
        <Card>
          <CardTitle>{t("wt.trend")}</CardTitle>
          <div className="mb-3 flex gap-2" role="tablist" aria-label={t("wt.range")}>
            {RANGES.map((r) => (
              <button
                key={r.id}
                role="tab"
                aria-selected={range === r.id}
                onClick={() => setRange(r.id)}
                className={`press min-h-10 rounded-full px-4 text-sm font-semibold ${range === r.id ? "bg-ink text-bg" : "bg-sunken text-ink-2"}`}
              >
                {t(r.label)}
              </button>
            ))}
          </div>
          {shown.length > 0 && latestShown ? (
            <WeightChart
              points={shown}
              goalKg={settings.goalWeightKg}
              dotLabel={t("wt.dot")}
              avgLabel={t("wt.avgLine")}
              touchLabel={t("wt.touch")}
              goalLabel={settings.goalWeightKg != null ? t("wt.goalLine", { n: settings.goalWeightKg }) : undefined}
              ariaLabel={t("wt.chartAria", { kg: latestShown.kg.toFixed(1), avg: latestShown.avg.toFixed(1) })}
            />
          ) : (
            <p className="py-8 text-center text-ink-2">{t("wt.emptyRange")}</p>
          )}
          {all.length < 3 && <p className="mt-2 text-sm text-ink-3">{t("wt.few")}</p>}
        </Card>
      )}

      {all.length > 0 && (
        <Card>
          <CardTitle>{t("wt.entries")}</CardTitle>
          <ul className="divide-y divide-line">
            {[...all].reverse().slice(0, showAll ? undefined : 10).map((p) => (
              <li key={p.day}>
                <button
                  onClick={() => setEditing({ day: p.day, kg: p.kg, existing: true })}
                  className="tabular flex min-h-14 w-full items-center justify-between text-start"
                >
                  <span className="text-ink-2">{formatDay(p.day, { weekday: "short", day: "numeric", month: "short", year: "numeric" })}</span>
                  <span>
                    <span className="font-semibold">{p.kg.toFixed(1)} {t("unit.kg")}</span>
                    <span className="ms-2 text-sm text-ink-3">{t("wt.avg", { n: p.avg.toFixed(1) })}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
          {all.length > 10 && !showAll && (
            <Button variant="ghost" className="w-full" onClick={() => setShowAll(true)}>
              {t("wt.showAll")} {all.length}
            </Button>
          )}
        </Card>
      )}

      <WeightSheet
        open={!!editing}
        onClose={() => setEditing(null)}
        day={editing?.day ?? today}
        initialKg={editing?.kg ?? settings.startWeightKg}
        canDelete={editing?.existing}
      />
    </div>
  );
}

function WaistCard({ today, logs }: { today: Day; logs: WaistLog[] }) {
  const { t } = useI18n();
  const [showAll, setShowAll] = useState(false);
  const [editing, setEditing] = useState<{ day: Day; cm: number; existing: boolean } | null>(null);
  const points = pointsFromValues(logs.map((l) => ({ day: l.day, value: l.cm })));
  const latest = points.at(-1);
  const change = latest ? latest.kg - points[0].kg : 0;
  const todayLog = logs.find((w) => w.day === today);

  return (
    <Card>
      <CardTitle>{t("waist.title")}</CardTitle>
      {latest ? (
        <>
          <p className="figure text-5xl font-bold">
            {latest.kg.toFixed(1)}
            <span className="text-2xl text-ink-2"> {t("unit.cm")}</span>
          </p>
          {points.length >= 2 && (
            <p className={`mt-2 text-[15px] ${change < 0 ? "font-semibold text-accent" : "text-ink-2"}`}>
              <Signed n={change} unit={t("unit.cm")} /> {t("waist.since")}
            </p>
          )}
        </>
      ) : (
        <p className="text-ink-2">{t("waist.empty")}</p>
      )}
      <Button
        className="mt-4 w-full text-lg"
        onClick={() => setEditing({ day: today, cm: todayLog?.cm ?? latest?.kg ?? WAIST_START, existing: !!todayLog })}
      >
        <Icon name="plus" /> {todayLog ? t("waist.update") : t("waist.log")}
      </Button>

      {points.length >= 2 && (
        <div className="mt-4">
          <WeightChart
            points={points}
            goalKg={null}
            dotLabel={t("waist.dot")}
            avgLabel={t("wt.avgLine")}
            touchLabel={t("wt.touch")}
            ariaLabel={t("waist.chartAria", { cm: latest!.kg.toFixed(1), avg: latest!.avg.toFixed(1) })}
          />
        </div>
      )}
      {points.length === 1 && <p className="mt-3 text-sm text-ink-3">{t("waist.few")}</p>}

      {points.length > 0 && (
        <ul className="mt-3 divide-y divide-line">
          {[...points].reverse().slice(0, showAll ? undefined : 5).map((p) => (
            <li key={p.day}>
              <button
                onClick={() => setEditing({ day: p.day, cm: p.kg, existing: true })}
                className="tabular flex min-h-14 w-full items-center justify-between text-start"
              >
                <span className="text-ink-2">{formatDay(p.day, { weekday: "short", day: "numeric", month: "short" })}</span>
                <span className="font-semibold">
                  {p.kg.toFixed(1)} {t("unit.cm")}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {points.length > 5 && !showAll && (
        <Button variant="ghost" className="w-full" onClick={() => setShowAll(true)}>
          {t("wt.showAll")} {points.length}
        </Button>
      )}

      <WaistSheet
        open={!!editing}
        onClose={() => setEditing(null)}
        day={editing?.day ?? today}
        initialCm={editing?.cm ?? WAIST_START}
        canDelete={editing?.existing}
      />
    </Card>
  );
}
