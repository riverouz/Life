"use client";

import { Safe } from "../Safe";
import { useState } from "react";
import { addDays, formatDay, type Day } from "@/lib/dates";
import { useEntries, useSettings, useToday, useWaists, useWeights } from "@/lib/hooks";
import { Icon } from "../Icon";
import { useI18n } from "@/lib/useI18n";
import { Button, Card, CardTitle, PageHeader, Skeleton } from "../ui";
import { WeightSheet } from "../WeightSheet";
import type { Key } from "@/lib/i18n";
import { lostAsThing, plateau, projectWeight, withAverage } from "@/lib/weightTrend";
import { Falcon } from "../mascot/Falcon";
import { WaistChart, WeightChart } from "./WeightChart";
import { Measurements } from "./Measures";
import { ProgressPhotos } from "./Photos";
import { SuitCard } from "./Suit";
import { Segments, useSegDir, useSegment } from "../Segments";

const BODY_TABS = ["weight", "photos", "tape"] as const;
const THING_EMOJI: Record<number, string> = { 1: "💧", 2: "🍗", 3: "🥔", 5: "🍚", 7: "🍉", 10: "🍚", 15: "🧳", 20: "🐑" };

const RANGES = [
  { id: "1m", label: "wt.1m", days: 30 },
  { id: "3m", label: "wt.3m", days: 91 },
  { id: "all", label: "wt.all", days: Infinity },
] as const satisfies readonly { id: string; label: Key; days: number }[];

export function WeightScreen() {
  const { t } = useI18n();
  const today = useToday();
  const settings = useSettings();
  const weights = useWeights();
  const waists = useWaists();
  const feasts = useEntries("feast");
  const [range, setRange] = useState<(typeof RANGES)[number]["id"]>("3m");
  const [showAll, setShowAll] = useState(false);
  const [editing, setEditing] = useState<{ day: Day; kg: number; existing: boolean } | null>(null);
  const [tab, setTab] = useSegment("body", "weight", BODY_TABS);
  const segDir = useSegDir(tab, BODY_TABS);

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
  const thing = lostAsThing(-change);
  const flat = plateau(all, today, settings.goalWeightKg ?? null);
  // A feast yesterday or the day before explains a jump on the scale.
  const feastAgo = [1, 2].find((n) => feasts?.some((e) => e.day === addDays(today, -n)));
  // The weight logged closest before (or on) a day, to label photos.
  const kgOn = (d: Day) => [...weights].filter((w) => w.day <= d).sort((x, y) => x.day.localeCompare(y.day)).at(-1)?.weightKg ?? null;

  return (
    <div className="stage space-y-4">
      <PageHeader
        title={t("nav.weight")}
        figure={latest ? latest.kg : settings.startWeightKg}
        decimals={1}
        figureFrom={settings.startWeightKg}
        figureTail={t("unit.kg")}
        unit={!latest ? t("clean.startKg") : toGoal == null ? t("scene.now") : toGoal <= 0 ? t("scene.atGoal") : t("scene.toGoal", { n: toGoal.toFixed(1) })}
        scene="body"
        mood="proud"
        progress={latest && settings.goalWeightKg != null && settings.startWeightKg > settings.goalWeightKg ? (settings.startWeightKg - latest.kg) / (settings.startWeightKg - settings.goalWeightKg) : null}
        chapterNo={4}
      />

      <Segments
        value={tab}
        onChange={setTab}
        items={[
          { id: "weight", emoji: "⚖️", label: t("bodyTab.weight") },
          { id: "photos", emoji: "📸", label: t("bodyTab.photos") },
          { id: "tape", emoji: "📏", label: t("bodyTab.tape") },
        ]}
      />
      <div key={tab} className="stage seg-panel space-y-4" data-dir={segDir}>
        {tab === "weight" && (
          <>
          <Card>
            {latest ? (
              <>
                <dl className="grid grid-cols-2 gap-2">
                  <Stat
                    value={`${Math.abs(change) < 0.05 ? "" : change < 0 ? "−" : "+"}${Math.abs(change).toFixed(1)}`}
                    unit={t("unit.kg")}
                    label={t("wt.sinceLabel")}
                    good={change < -0.05}
                  />
                  {toGoal != null && (
                    <Stat
                      value={toGoal > 0 ? toGoal.toFixed(1) : "🎉"}
                      unit={toGoal > 0 ? t("unit.kg") : undefined}
                      label={toGoal > 0 ? t("wt.goalLabel") : t("wt.goalHit")}
                      good={toGoal <= 0}
                    />
                  )}
                  {bmi != null && <Stat value={bmi.toFixed(1)} label={t("wt.bmiLabel")} />}
                  {settings.showWaist !== false && waists.at(-1) && (
                    <Stat value={String(waists.at(-1)!.cm)} unit={t("unit.cm")} label={t("waist.trend")} />
                  )}
                </dl>
                {thing && (
                  <p className="lost-thing mt-3">
                    <span aria-hidden>{THING_EMOJI[thing]}</span> {t("thing.line", { thing: t(`thing.${thing}`) })}
                  </p>
                )}
                {projection && (
                  <p className="mt-3 rounded-2xl bg-accent-soft px-3 py-2.5 text-[15px]">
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
                {feastAgo && (
                  <p className="mt-3 rounded-2xl bg-sunken px-3 py-2.5 text-[14px] text-ink-2">
                    🍖 {t("feast.scale", { when: t(feastAgo === 1 ? "feast.yesterday" : "feast.twoDays") })}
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

          {flat && (
            <Card className="plateau-card animate-rise">
              <div className="flex items-start gap-3">
                <Falcon mood="focus" size={54} />
                <div className="min-w-0 flex-1">
                  <p className="text-[16px] font-bold leading-snug">{t("plat.title", { n: flat.days })}</p>
                  <p className="mt-1 text-[14px] leading-snug text-ink-2">{t("plat.body")}</p>
                </div>
              </div>
              <ul className="mt-3 grid gap-2">
                {(["plat.1", "plat.2", "plat.3", "plat.4"] as const).map((k) => (
                  <li key={k} className="plateau-tip">{t(k)}</li>
                ))}
              </ul>
              {settings.showWaist !== false && <p className="mt-3 text-[13px] text-ink-3">{t("plat.tape")}</p>}
            </Card>
          )}

          {settings.showWaist !== false && waists.length > 0 && (
            <Card>
              <CardTitle>{t("waist.trend")}</CardTitle>
              <p className="figure text-4xl font-bold">
                {waists.at(-1)!.cm}
                <span className="text-xl text-ink-2"> {t("unit.cm")}</span>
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
              <CardTitle>{t("wt.trend")}</CardTitle>
              <div className="mb-3 flex gap-2" role="tablist" aria-label={t("wt.range")}>
                {RANGES.map((r) => (
                  <button
                    key={r.id}
                    role="tab"
                    aria-selected={range === r.id}
                    onClick={() => setRange(r.id)}
                    className={`press min-h-10 rounded-full px-4 text-sm font-semibold ${range === r.id ? "bg-accent text-accent-ink" : "bg-sunken text-ink-2"}`}
                  >
                    {t(r.label)}
                  </button>
                ))}
              </div>
              {shown.length > 0 ? (
                <WeightChart points={shown} goalKg={settings.goalWeightKg} />
              ) : (
                <p className="py-8 text-center text-ink-2">{t("wt.emptyRange")}</p>
              )}
            </Card>
          )}

          {all.length > 0 && (
            <Card>
              <CardTitle>{t("wt.entries")}</CardTitle>
              <ul className="space-y-2">
                {[...all].reverse().slice(0, showAll ? undefined : 10).map((p) => (
                  <li key={p.day} className="todo-row rounded-2xl">
                    <button
                      onClick={() => setEditing({ day: p.day, kg: p.kg, existing: true })}
                      className="press flex min-h-14 w-full items-center justify-between gap-3 px-3 text-start"
                    >
                      <span className="text-ink-2">{formatDay(p.day, { weekday: "short", day: "numeric", month: "short", year: "numeric" })}</span>
                      <span className="text-end">
                        <span className="figure block font-bold">{p.kg.toFixed(1)} {t("unit.kg")}</span>
                        <span className="block text-sm text-ink-3">{t("wt.avg", { n: p.avg.toFixed(1) })}</span>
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
          </>
        )}
        {tab === "photos" && <Safe name="ProgressPhotos"><ProgressPhotos today={today} kgOn={kgOn} /></Safe>}
        {tab === "tape" && (
          <>
            <Measurements today={today} heightCm={settings.heightCm} waists={waists ?? []} />
            <Safe name="SuitCard"><SuitCard today={today} wedding={settings.weddingDate} /></Safe>
          </>
        )}
      </div>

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

function Stat({ value, unit, label, good }: { value: string; unit?: string; label: string; good?: boolean }) {
  return (
    <div className="stat-tile">
      <p className={`figure text-[1.7rem] leading-none font-bold ${good ? "text-accent" : ""}`}>
        <bdi>{value}</bdi>
        {unit && <span className="ms-1 text-sm font-semibold text-ink-3">{unit}</span>}
      </p>
      <p className="mt-1.5 text-xs font-semibold text-ink-2">{label}</p>
    </div>
  );
}
