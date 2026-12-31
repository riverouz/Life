"use client";

import { Safe } from "../Safe";
import { useState } from "react";
import { addDays, formatDay, type Day } from "@/lib/dates";
import { useEntries, useSettings, useToday, useWaists, useWeights } from "@/lib/hooks";
import { openLog } from "@/lib/log";
import { useI18n } from "@/lib/useI18n";
import { Button, Card, CardTitle, Skeleton } from "../ui";
import type { Key } from "@/lib/i18n";
import { lostAsThing, plateau, projectWeight, withAverage } from "@/lib/weightTrend";
import { Tabs } from "../us/me/Page";
import { Falcon } from "../mascot/Falcon";
import { WaistChart, WeightChart } from "./WeightChart";
import { Measurements } from "./Measures";
import { ProgressPhotos } from "./Photos";

const THING_EMOJI: Record<number, string> = { 1: "💧", 2: "🍗", 3: "🥔", 5: "🍚", 7: "🍉", 10: "🍚", 15: "🧳", 20: "🐑" };

const RANGES = [
  { id: "1m", label: "wt.1m", days: 30 },
  { id: "3m", label: "wt.3m", days: 91 },
  { id: "all", label: "wt.all", days: Infinity },
  { id: "wed", label: "wt.toWedding", days: Infinity },
] as const satisfies readonly { id: string; label: Key; days: number }[];

/** Weight, waist, tape and photos, all looking back. You log the scale on Today. */
export function BodyPanel() {
  const { t, lang } = useI18n();
  const ar = lang === "ar";
  const today = useToday();
  const settings = useSettings();
  const weights = useWeights();
  const waists = useWaists();
  const feasts = useEntries("feast");
  const [range, setRange] = useState<(typeof RANGES)[number]["id"]>("3m");
  const [showAll, setShowAll] = useState(false);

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
  const thing = lostAsThing(-change);
  const flat = plateau(all, today, settings.goalWeightKg ?? null);
  const proj = projectWeight(all, today, settings.weddingDate, settings.goalWeightKg ?? 0);
  // A feast yesterday or the day before explains a jump on the scale.
  const feastAgo = [1, 2].find((n) => feasts?.some((e) => e.day === addDays(today, -n)));
  // The weight logged closest before (or on) a day, to label photos.
  const kgOn = (d: Day) => [...weights].filter((w) => w.day <= d).sort((x, y) => x.day.localeCompare(y.day)).at(-1)?.weightKg ?? null;

  return (
    <div className="space-y-4">
          <Card>
            <CardTitle
              icon="⚖️"
              tone="body"
              right={
                <button type="button" data-paper onClick={() => openLog("weight")} className="st-chip-btn">
                  {ar ? "+ سجّل وزن" : "+ Log weight"}
                </button>
              }
            >
              {t("bodyTab.weight")}
            </CardTitle>
            {latest ? (
              <>
                <p className="figure mb-3 text-5xl font-extrabold tracking-tight">
                  {latest.kg.toFixed(1)}
                  <span className="text-xl text-ink-2"> {t("unit.kg")}</span>
                </p>
                <dl className="grid grid-cols-3 gap-2">
                  <Stat
                    value={`${Math.abs(change) < 0.05 ? "" : change < 0 ? "−" : "+"}${Math.abs(change).toFixed(1)}`}
                    label={t("wt.sinceLabel")}
                    good={change < -0.05}
                  />
                  {toGoal != null && (
                    <Stat
                      value={toGoal > 0 ? toGoal.toFixed(1) : "🎉"}
                      label={toGoal > 0 ? t("wt.goalLabel") : t("wt.goalHit")}
                      good={toGoal <= 0}
                    />
                  )}
                  {bmi != null && <Stat value={bmi.toFixed(1)} label={t("wt.bmiLabel")} />}
                </dl>
                {proj && (
                  <div className="st-paper st-pace-strip" data-paper>
                    <b className="u-num" dir="ltr">{proj.perWeek.toFixed(1)} {t("unit.kg")}/{ar ? "أسبوع" : "wk"}</b>
                    <span>
                      {proj.reachesFloorOn
                        ? `${ar ? "تصل للهدف تقريباً" : "Est. goal"} · ${formatDay(proj.reachesFloorOn, { day: "numeric", month: "short" })}`
                        : `${ar ? "المتوقع" : "Projected"}: ${proj.projected.toFixed(1)} ${t("unit.kg")}`}
                    </span>
                  </div>
                )}
                <div className="lk-trend"><Tabs value={range} onChange={setRange} items={RANGES.map((r) => ({ id: r.id, label: t(r.label) }))} />
              {shown.length > 0 ? (
                <WeightChart points={all} from={from} goalKg={settings.goalWeightKg} wedding={settings.weddingDate} toWedding={range === "wed"} />
              ) : (
                <p className="py-8 text-center text-ink-2">{t("wt.emptyRange")}</p>
              )}</div>
                {thing && (
                  <p className="lk-thing">
                    <span aria-hidden>{THING_EMOJI[thing]}</span> {t("thing.line", { thing: t(`thing.${thing}`) })}
                  </p>
                )}
                {feastAgo && (
                  <p className="mt-3 rounded-2xl bg-sunken px-3 py-2.5 text-[0.875rem] text-ink-2">
                    🍖 {t("feast.scale", { when: t(feastAgo === 1 ? "feast.yesterday" : "feast.twoDays") })}
                  </p>
                )}
              </>
            ) : (
              <p className="text-ink-2">{t("wt.none")}</p>
            )}
          </Card>

          {flat && (
            <Card className="plateau-card animate-rise">
              <div className="flex items-start gap-3">
                <Falcon mood="focus" size={54} />
                <div className="min-w-0 flex-1">
                  <p className="text-[1rem] font-bold leading-snug">{t("plat.title", { n: flat.days })}</p>
                  <p className="mt-1 text-[0.875rem] leading-snug text-ink-2">{t("plat.body")}</p>
                </div>
              </div>
              <ul className="mt-3 grid gap-2">
                {(["plat.1", "plat.2", "plat.3", "plat.4"] as const).map((k) => (
                  <li key={k} className="plateau-tip">{t(k)}</li>
                ))}
              </ul>
              {settings.showWaist !== false && <p className="mt-3 text-[0.8125rem] text-ink-3">{t("plat.tape")}</p>}
            </Card>
          )}

          {settings.showWaist !== false && waists.length > 0 && (
            <Card>
              <CardTitle>{t("waist.trend")}</CardTitle>
              <p className="figure text-4xl font-bold">
                {waists.at(-1)!.cm}
                <span className="text-xl text-ink-2"> {t("unit.cm")}</span>
              </p>
              <p className="tabular mt-1 text-[0.9375rem] text-ink-2">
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

          <Measurements heightCm={settings.heightCm} waists={waists ?? []} />
          <Safe name="ProgressPhotos"><ProgressPhotos today={today} kgOn={kgOn} /></Safe>
          {all.length > 0 && (
            <Card>
              <CardTitle>{t("wt.entries")}</CardTitle>
              <ul className="u v-weighs">
                {[...all].reverse().slice(0, showAll ? undefined : 4).map((p, i, list) => {
                  const before = list[i + 1] ?? all[all.length - i - 2], d = before ? p.kg - before.kg : 0;
                  return (
                    <li key={p.day}>
                      <span className="u-grow">{formatDay(p.day, { weekday: "short", day: "numeric", month: "short" })}</span>
                      {Math.abs(d) >= 0.05 && <small className="u-num" data-down={(d < 0 && (settings.goalWeightKg ?? 0) < settings.startWeightKg) || undefined} dir="ltr">{d < 0 ? "−" : "+"}{Math.abs(d).toFixed(1)}</small>}
                      <b className="u-num" dir="ltr">{p.kg.toFixed(1)}</b>
                    </li>
                  );
                })}
              </ul>
              {all.length > 4 && (
                <Button data-paper variant="ghost" className="w-full" onClick={() => setShowAll((v) => !v)}>
                  {showAll ? (ar ? "عرض أقل" : "Show less") : `${t("wt.showAll")} ${all.length}`}
                </Button>
              )}
            </Card>
          )}
    </div>
  );
}

function Stat({ value, label, good }: { value: string; label: string; good?: boolean }) {
  return (
    <div className="stat-tile st-paper" data-paper>
      <p className={`figure text-[1.45rem] leading-none font-bold ${good ? "text-accent" : ""}`}>
        <bdi>{value}</bdi>
      </p>
      <p className="mt-1.5 text-xs font-semibold text-ink-2">{label}</p>
    </div>
  );
}
