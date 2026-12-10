"use client";

import { useState } from "react";
import { addDays, formatDay, type Day } from "@/lib/dates";
import { useSettings, useToday, useWaists, useWeights } from "@/lib/hooks";
import { Icon } from "../Icon";
import { useI18n } from "@/lib/useI18n";
import { Button, Card, CardTitle, PageHeader, Skeleton } from "../ui";
import { WeightSheet } from "../WeightSheet";
import { projectWeight, withAverage } from "@/lib/weightTrend";
import { WaistChart, WeightChart } from "./WeightChart";

const RANGES = [
  { id: "1m", label: "1 month", days: 30 },
  { id: "3m", label: "3 months", days: 91 },
  { id: "all", label: "All", days: Infinity },
] as const;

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

  return (
    <div className="stage space-y-4">
      <PageHeader
        title={t("wt.title")}
        sub={t("wt.sub")}
        right={
          latest ? (
            <p className="figure text-end text-4xl leading-none font-bold">
              {latest.kg.toFixed(1)}
              <span className="text-lg font-semibold opacity-80"> kg</span>
            </p>
          ) : undefined
        }
      />

      <Card>
        {latest ? (
          <>
            <div className="tabular flex flex-wrap gap-x-4 gap-y-1 text-[15px] text-ink-2">
              <span className={change < 0 ? "font-semibold text-accent" : ""}>
                {t("wt.since", { sign: change <= 0 ? "−" : "+", n: Math.abs(change).toFixed(1) })}
              </span>
              {toGoal != null && <span>{toGoal > 0 ? `${toGoal.toFixed(1)} kg to goal` : "Goal reached 🎉"}</span>}
              {bmi && <span>{t("wt.bmi", { n: bmi.toFixed(1) })}</span>}
              {settings.showWaist !== false && waists.at(-1) && <span>{t("waist.cm", { n: waists.at(-1)!.cm })}</span>}
            </div>
            {projection && (
              <p className="tabular mt-3 rounded-2xl bg-accent-soft px-3 py-2.5 text-[15px]">
                💍 At your recent pace ({"\u2212"}
                {Math.abs(projection.perWeek).toFixed(1)} kg/week),{" "}
                {projection.reachesFloorOn ? (
                  <>
                    you&apos;d reach <span className="font-bold">{projection.projected.toFixed(0)} kg</span> around{" "}
                    {formatDay(projection.reachesFloorOn, { month: "long", year: "numeric" })}, before the wedding.
                  </>
                ) : (
                  <>
                    about <span className="font-bold">{projection.projected.toFixed(0)} kg</span> by the wedding on{" "}
                    {formatDay(settings.weddingDate, { day: "numeric", month: "long" })}.
                  </>
                )}{" "}
                A guess, not a promise.
              </p>
            )}
          </>
        ) : (
          <p className="text-ink-2">No weigh-ins yet. Step on the scale whenever. Once a week is plenty.</p>
        )}
        <Button
          className="mt-4 w-full text-lg"
          onClick={() => setEditing({ day: today, kg: todayLog?.weightKg ?? latest?.kg ?? settings.startWeightKg, existing: !!todayLog })}
        >
          <Icon name="plus" /> {todayLog ? "Update today's weight" : "Log today's weight"}
        </Button>
      </Card>

      {settings.showWaist !== false && waists.length > 0 && (
        <Card>
          <CardTitle>{t("waist.trend")}</CardTitle>
          <p className="figure text-4xl font-bold">
            {waists.at(-1)!.cm}
            <span className="text-xl text-ink-2"> cm</span>
          </p>
          <p className="tabular mt-1 text-[15px] text-ink-2">
            {(() => {
              const first = waists[0];
              const last = waists.at(-1)!;
              const delta = last.cm - first.cm;
              const date = formatDay(first.day, { day: "numeric", month: "short" });
              if (waists.length < 2) return t("waist.one");
              if (Math.abs(delta) < 0.1) return t("waist.sinceSame", { date });
              return t(delta < 0 ? "waist.sinceDown" : "waist.sinceUp", { n: Math.abs(delta).toFixed(1), date });
            })()}
          </p>
          <WaistChart points={waists.map((w) => ({ day: w.day, cm: w.cm }))} />
        </Card>
      )}

      {all.length > 0 && (
        <Card>
          <CardTitle>Trend</CardTitle>
          <div className="mb-3 flex gap-2" role="tablist" aria-label="Time range">
            {RANGES.map((r) => (
              <button
                key={r.id}
                role="tab"
                aria-selected={range === r.id}
                onClick={() => setRange(r.id)}
                className={`press min-h-10 rounded-full px-4 text-sm font-semibold ${range === r.id ? "bg-ink text-bg" : "bg-sunken text-ink-2"}`}
              >
                {r.label}
              </button>
            ))}
          </div>
          {shown.length > 0 ? (
            <WeightChart points={shown} goalKg={settings.goalWeightKg} />
          ) : (
            <p className="py-8 text-center text-ink-2">No weigh-ins in this range.</p>
          )}
          {all.length < 3 && <p className="mt-2 text-sm text-ink-3">A few more weigh-ins and the trend line gets interesting.</p>}
        </Card>
      )}

      {all.length > 0 && (
        <Card>
          <CardTitle>Entries</CardTitle>
          <ul className="divide-y divide-line">
            {[...all].reverse().slice(0, showAll ? undefined : 10).map((p) => (
              <li key={p.day}>
                <button
                  onClick={() => setEditing({ day: p.day, kg: p.kg, existing: true })}
                  className="tabular flex min-h-14 w-full items-center justify-between text-left"
                >
                  <span className="text-ink-2">{formatDay(p.day, { weekday: "short", day: "numeric", month: "short", year: "numeric" })}</span>
                  <span>
                    <span className="font-semibold">{p.kg.toFixed(1)} kg</span>
                    <span className="ml-2 text-sm text-ink-3">avg {p.avg.toFixed(1)}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
          {all.length > 10 && !showAll && (
            <Button variant="ghost" className="w-full" onClick={() => setShowAll(true)}>
              Show all {all.length}
            </Button>
          )}
        </Card>
      )}

      <WeightSheet
        open={!!editing}
        onClose={() => setEditing(null)}
        day={editing?.day ?? today}
        initialKg={editing?.kg ?? settings.startWeightKg}
        initialWaist={waists.find((w) => w.day === (editing?.day ?? today))?.cm ?? null}
        showWaist={settings.showWaist !== false}
        canDelete={editing?.existing}
      />
    </div>
  );
}
