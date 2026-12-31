"use client";

import { useState } from "react";
import { formatDay, type Day } from "@/lib/dates";
import { putEntry } from "@/lib/entries";
import { vibrate } from "@/lib/haptics";
import { useEntries, useWatchFat } from "@/lib/hooks";
import type { Key } from "@/lib/i18n";
import { falconReact } from "@/lib/mascot";
import { latestMeasureLog, measureChange, MEASURES, navyBodyFat, type Measure } from "@/lib/measures";
import { useI18n } from "@/lib/useI18n";
import { Button, Card, CardTitle } from "../ui";
import { toast } from "@/lib/toast";
import { readNum } from "@/lib/num";
import { Rings } from "../us/health/Rings";

const EMOJI: Record<Measure, string> = { chest: "🫁", shoulders: "🧍", hips: "🍑", arm: "💪", thigh: "🦵", neck: "📏" };

/** The tape numbers and body fat, to read. Logging them lives on Today (MeasureForm). */
export function Measurements({ heightCm, waists }: { heightCm: number; waists: readonly { day: Day; cm: number }[] }) {
  const { t } = useI18n();
  const rows = useEntries("measure");
  const watch = useWatchFat();
  if (!rows) return null;
  const logs = rows.map((r) => ({ day: r.day ?? "", data: r.data as Partial<Record<Measure, number>> }));
  const latest = latestMeasureLog(logs);
  // Body fat from the tape: neck from here, waist from the weigh-in log.
  const neck = measureChange(logs, "neck");
  const firstNeck = neck ? neck.now - neck.delta : null;
  // A real reading (watch or smart scale) beats the tape estimate.
  const fromWatch = Boolean(watch?.length);
  const bfNow = fromWatch ? watch!.at(-1)!.pct : neck && waists.length ? navyBodyFat(waists[waists.length - 1].cm, neck.now, heightCm) : null;
  const bfFirst = fromWatch ? watch![0].pct : firstNeck != null && waists.length ? navyBodyFat(waists[0].cm, firstNeck, heightCm) : null;
  const bfDelta = bfNow != null && bfFirst != null ? Math.round((bfNow - bfFirst) * 10) / 10 : 0;
  return (
      <Card className="st-paper">
        <CardTitle icon="📏" tone="body" sub={latest ? t("measure.subLast", { date: formatDay(latest.day, { day: "numeric", month: "short" }) }) : t("measure.sub")}>
          {t("measure.title")}
        </CardTitle>
        {bfNow != null ? (
          <div className="bf-row mb-2.5">
            <div className="flex min-w-0 items-center gap-3">
              <Rings size={64} width={9} parts={[{ id: "fat", v: bfNow / 40, hue: "var(--v-stand)" }]} />
              <b className="figure text-[1.75rem] leading-none tabular" dir="ltr">{bfNow.toFixed(1)}%</b>
              <div>
                <p className="text-[0.7812rem] font-semibold text-ink-3">{t("bf.title")}</p>
                {fromWatch && <p className="text-[0.7188rem] text-ink-3">{t("bf.fromWatch")}</p>}
              </div>
            </div>
            {bfDelta !== 0 && (
              <span className={`rounded-full bg-card px-3 py-1 text-[0.8125rem] font-bold tabular shadow-sm ${bfDelta < 0 ? "text-accent" : "text-ink-3"}`}>
                {bfDelta < 0 ? "▼" : "▲"} {Math.abs(bfDelta).toFixed(1)}
              </span>
            )}
          </div>
        ) : (
          !fromWatch && !neck && waists.length > 0 && <p className="mb-2.5 text-[0.7812rem] text-ink-3">{t("bf.need")}</p>
        )}
        <div className="grid grid-cols-3 gap-1.5">
          {MEASURES.map((m) => {
            const c = measureChange(logs, m);
            return (
              <div key={m} className="stat-tile st-paper !p-2.5" data-paper>
                <p className="text-[0.75rem] font-semibold text-ink-3">
                  <span aria-hidden>{EMOJI[m]}</span> {t(`measure.${m}` as Key)}
                </p>
                <p className="figure mt-1 text-[1.45rem] leading-none font-bold">
                  {c ? c.now : "–"}
                </p>
                {c && c.delta !== 0 && (
                  <p className={`mt-1 text-[0.875rem] font-bold tabular ${c.delta < 0 ? "text-accent" : "text-ink-3"}`}>
                    {c.delta < 0 ? "▼" : "▲"} {Math.abs(c.delta).toFixed(1)}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </Card>
  );
}

/** Today's tape numbers: a grid of fields and one save. Lives on Today, under More to log. */
export function MeasureForm({ today }: { today: Day }) {
  const { t, lang } = useI18n();
  const rows = useEntries("measure");
  const todayLog = (rows ?? []).find((r) => r.day === today)?.data as Partial<Record<Measure, number>> | undefined;
  const prevLogs = (rows ?? [])
    .filter((r) => r.day && r.day !== today)
    .map((r) => ({ day: r.day!, data: r.data as Partial<Record<Measure, number>> }));
  const prevLatest = latestMeasureLog(prevLogs);
  const [draft, setDraft] = useState<Record<string, string> | null>(null);
  const shown = draft ?? Object.fromEntries(MEASURES.map((m) => [m, todayLog?.[m] != null ? String(todayLog[m]) : ""]));
  const save = () => {
    const data: Partial<Record<Measure, number>> = {};
    for (const m of MEASURES) {
      const v = readNum(String(shown[m] ?? ""));
      if (Number.isFinite(v) && v >= 10 && v <= 250) data[m] = Math.round(v * 10) / 10;
    }
    if (!Object.keys(data).length) return;
    vibrate("done");
    falconReact("log");
    toast("📏", t("measure.saved"));
    void putEntry({ id: `measure-${today}`, kind: "measure", day: today, data });
    setDraft(null);
  };
  if (!rows) return null;
  return (
    <Card className="st-paper">
      <CardTitle icon="📏" tone="body" sub={t("measure.sub")}>
        {t("measure.title")}
      </CardTitle>
      {!todayLog && prevLatest && (
        <div className="mb-2.5 flex justify-end">
          <button
            type="button"
            className="st-chip-btn"
            data-paper
            onClick={() => {
              vibrate("tick");
              setDraft(Object.fromEntries(MEASURES.map((m) => [m, prevLatest.data[m] != null ? String(prevLatest.data[m]) : ""])));
            }}
          >
            {lang === "ar" ? "↺ نسخ آخر قياس" : "↺ Fill last values"}
          </button>
        </div>
      )}
      <div
        className="grid grid-cols-2 gap-2"
        onKeyDown={(e) => {
          if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
            e.preventDefault();
            save();
          }
        }}
      >
        {MEASURES.map((m) => (
          <label key={m} className="rounded-2xl bg-sunken p-3">
            <span className="block text-[0.7812rem] font-semibold text-ink-3">
              {EMOJI[m]} {t(`measure.${m}` as Key)}
            </span>
            <span className="flex items-baseline gap-1">
              <input
                inputMode="decimal"
                value={shown[m] ?? ""}
                onChange={(e) => setDraft({ ...shown, [m]: e.target.value })}
                placeholder={prevLatest?.data[m] != null ? String(prevLatest.data[m]) : "–"}
                className="figure w-full bg-transparent text-2xl outline-none"
              />
              <span className="text-sm text-ink-3">{t("unit.cm")}</span>
            </span>
          </label>
        ))}
      </div>
      <Button className="btn-gold mt-3 w-full" onClick={save}>
        {t("measure.save")}
      </Button>
    </Card>
  );
}
