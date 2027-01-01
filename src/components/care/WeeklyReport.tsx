"use client";

import { useMemo, useState } from "react";
import { show } from "@/lib/duo/overlay";
import { useDuo } from "@/lib/duo/useDuo";
import { addDays, daysBetween, formatDay, type Day } from "@/lib/dates";
import { useCheckins, useEntries, usePrefs, useSets, useSettings, useWeights } from "@/lib/hooks";
import { drawReportCard, shareBlob } from "@/lib/shareCard";
import { toast } from "@/lib/toast";
import { weekStartOf } from "@/lib/insights";
import { weekFocus, weekReport } from "@/lib/report";
import type { Key } from "@/lib/i18n";
import { workoutDays } from "@/lib/workouts";
import { useI18n } from "@/lib/useI18n";
import { Card, CardTitle } from "../ui";

export type ReportRow = [emoji: string, label: string, value: string];

/** The week's numbers, Saturday to Friday, shared by the card and the story. */
/** The Saturday-to-Friday week holding `today`; `now` is the real date, for the days left to the wedding. */
export function useWeek(today: Day, now: Day = today) {
  const { t, lang } = useI18n();
  const prefs = usePrefs();
  const settings = useSettings();
  const checkins = useCheckins();
  const weights = useWeights();
  const sets = useSets();
  const cravings = useEntries("craving");
  const journal = useEntries("journal");
  const dance = useEntries("dance");
  const start = weekStartOf(today);
  const r = useMemo(() => {
    if (!checkins || !weights || !sets) return null;
    const inWeek = (d: Day | null) => d != null && d >= start && d <= addDays(start, 6);
    return weekReport({
      start,
      sleep: checkins.sleep,
      moods: checkins.moods,
      water: checkins.water,
      weights,
      workoutDays: workoutDays(sets),
      cravingsWon: (cravings ?? []).filter((c) => c.data.outcome === "won" && inWeek(c.day)).length,
      journalCount: (journal ?? []).filter((j) => inWeek(j.day)).length,
    });
  }, [checkins, weights, sets, cravings, journal, start]);
  if (!r) return null;
  const focus = weekFocus(r);
  const none = t("report.none");
  const rows: ReportRow[] = [
    ["😴", t("report.sleep"), r.sleepAvg != null ? t("report.sleepVal", { avg: r.sleepAvg, score: r.sleepScore ?? 0 }) : none],
    ["💧", t("report.water"), t("report.waterVal", { n: r.waterDays })],
    ["🏋️", t("report.workouts"), String(r.workouts)],
    ["🙂", t("report.mood"), r.moodAvg != null ? t("report.moodVal", { n: r.moodAvg }) : none],
    ["⚖️", t("report.weight"), r.weightDelta != null ? t("report.weightVal", { n: (r.weightDelta > 0 ? "+" : "") + r.weightDelta }) : none],
    ["🍫", t("report.cravings"), String(r.cravingsWon)],
  ];
  const danceMin = (dance ?? []).reduce((n, d) => (d.day && d.day >= start && d.day <= addDays(start, 6) ? n + (Number(d.data.min) || 0) : n), 0);
  if (danceMin > 0) rows.push(["💃", t("dance.title"), t("dance.weekVal", { n: danceMin })]);
  const span = `${formatDay(start, { day: "numeric", month: "short" })} – ${formatDay(addDays(start, 6), { day: "numeric", month: "short" })}`;
  const left = settings ? daysBetween(now, settings.weddingDate) : -1;
  const name = prefs.falconName.trim() || t("falcon.name");
  const share = async () => {
    const blob = await drawReportCard({
      title: t("report.shareTitle"),
      sub: span,
      rows: rows.map(([e, label, val]) => [e, label, val]),
      line: left > 0 ? t("report.shareLine", { name, n: left }) : name,
      rtl: lang === "ar",
    });
    const res = blob ? await shareBlob(blob, "week.png") : "failed";
    if (res === "saved") toast("🖼️", t("share.saved"));
    else if (res === "failed") toast("⚠️", t("share.failed"));
  };
  return { r, rows, focus, start, span, left, name, share, workoutGoal: settings?.workoutGoalDays ?? 3 };
}

/** Saturday to Friday at a glance, in Journey. Plays as a short story too. */
export function WeeklyReport({ today }: { today: Day }) {
  const { t, lang } = useI18n();
  const duo = useDuo();
  const [sentChat, setSentChat] = useState(false);
  const week = useWeek(today);
  if (!week) return null;
  const { rows, focus, share } = week;
  return (
    <Card className="st-paper">
      <CardTitle icon="📊" tone="accent">
        {t("report.title")}
      </CardTitle>
      <div className="divide-y divide-line">
        {/* Sleep, water and workouts already sit in the week card above; the shared picture keeps them. */}
        {rows.slice(3).map(([e, label, val]) => (
          <div key={label} className="flex items-center justify-between gap-3 py-2.5 text-[0.9375rem]">
            <span className="flex items-center gap-2.5 text-ink-2"><span aria-hidden>{e}</span>{label}</span>
            <span className="tabular font-bold">{val}</span>
          </div>
        ))}
      </div>
      <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
        <p className="text-[0.8125rem] text-ink-3">{t(focus ? (`report.next.${focus}` as Key) : "report.note")}</p>
        <div className="flex shrink-0 flex-wrap gap-1.5">
          {duo.phase === "paired" && (
            <button
              type="button"
              data-paper
              disabled={sentChat}
              className="press min-h-10 rounded-full border border-line px-3 text-[0.8125rem] font-bold disabled:opacity-50"
              onClick={() => {
                const body = `📊 ${t("report.title")} (${week.span}): ${rows.slice(0, 4).map(([e, , v]) => `${e} ${v}`).join(" · ")}`;
                setSentChat(true);
                void import("@/lib/duo/store")
                  .then(({ post }) => post({ kind: "text", body }))
                  .then(() => toast("💬", lang === "ar" ? "انرسلت للشات" : "Shared to chat"))
                  .catch(() => {
                    setSentChat(false);
                    toast("⚠️", t("share.failed"));
                  });
              }}
            >
              {sentChat ? "💬 ✓" : (lang === "ar" ? "💬 للشات" : "💬 Chat")}
            </button>
          )}
          <button type="button" data-paper className="press min-h-10 rounded-full bg-accent px-3.5 text-[0.8125rem] font-bold on-fill" onClick={() => show({ k: "story", day: today })}>
            ▶ {t("story.play")}
          </button>
          <button type="button" data-paper className="press min-h-10 rounded-full border border-line px-3 text-[0.8125rem] font-bold" onClick={() => void share()}>
            ↗ {t("share.btn")}
          </button>
        </div>
      </div>
    </Card>
  );
}
