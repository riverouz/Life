"use client";

import { useEffect, useState, type CSSProperties } from "react";
import { badgeList, longestRun, type BadgeFacts } from "@/lib/badges";
import { challengesWon } from "@/lib/challenge";
import type { Settings, WeightLog } from "@/lib/db";
import { daysBetween, formatDay, type Day } from "@/lib/dates";
import { markSeen } from "@/lib/entries";
import { post } from "@/lib/duo/store";
import { useDuo } from "@/lib/duo/useDuo";
import { vibrate } from "@/lib/haptics";
import { useCheckins, useEntries, usePrefs } from "@/lib/hooks";
import { quote, type Key } from "@/lib/i18n";
import { falconReact } from "@/lib/mascot";
import { usePhotos } from "@/lib/photos";
import { toast } from "@/lib/toast";
import { useI18n } from "@/lib/useI18n";
import { Icon, type IconName } from "../Icon";
import { Bean } from "../us/Bean";
import { Medals } from "../us/me/Shelf";

/** Formats a bilingual chat-ready summary line of the journey so far. */
export function formatYearSummaryText(opts: {
  days: number;
  lostKg: number;
  workouts: number;
  waterGlasses: number;
  bestStreak: number;
  lang: "en" | "ar";
}): string {
  const { days, lostKg, workouts, waterGlasses, bestStreak, lang } = opts;
  const kgBit = lostKg > 0 ? (lang === "ar" ? ` · -${lostKg.toFixed(1)} كغم` : ` · -${lostKg.toFixed(1)} kg`) : "";
  return lang === "ar"
    ? `✨ رحلتنا للآن: ${days} يوم مسجل${kgBit} · 🏋️ ${workouts} تمرين · 💧 ${waterGlasses.toLocaleString("en-US")} كوب · 🔥 سلسلة ${bestStreak}`
    : `✨ Journey so far: ${days} days logged${kgBit} · 🏋️ ${workouts} workouts · 💧 ${waterGlasses.toLocaleString("en-US")} glasses · 🔥 ${bestStreak} streak`;
}

type Ins = {
  settings: Settings;
  weights: WeightLog[];
  workoutDays: ReadonlySet<Day>;
  doneDays: Map<string, ReadonlySet<Day>>;
  today: Day;
};

/** Gathers every count the badges and the year card need. */
function useFacts({ settings, weights, workoutDays, doneDays }: Ins): (BadgeFacts & { waterGlasses: number; sleepAvg: number | null; breathMin: number; days: number }) | null {
  const checkins = useCheckins();
  const breathe = useEntries("breathe");
  const craving = useEntries("craving");
  const letter = useEntries("letter");
  const measure = useEntries("measure");
  const journal = useEntries("journal");
  const gratitude = useEntries("gratitude");
  const groom = useEntries("groom");
  const photos = usePhotos("progress");
  const challenge = useEntries("challenge");
  const speech = useEntries("speech");
  const worryGone = useEntries("worry-gone");
  const dance = useEntries("dance");
  const posture = useEntries("posture");
  if (!checkins || !breathe || !craving || !letter || !measure || !journal || !gratitude || !groom || !photos || !challenge || !speech) return null;
  const sorted = [...weights].sort((a, b) => a.day.localeCompare(b.day));
  const latest = sorted.at(-1)?.weightKg;
  const sleeps = [...checkins.sleep.values()].filter((h) => Number.isFinite(h) && h > 0);
  const loggedDays = new Set<Day>([
    ...sorted.map((w) => w.day),
    ...checkins.moods.keys(),
    ...checkins.sleep.keys(),
    ...[...checkins.water.entries()].filter(([, w]) => w.count > 0).map(([d]) => d),
    ...[...doneDays.values()].flatMap((s) => [...s]),
  ]);
  return {
    weighIns: sorted.length,
    lostKg: latest != null ? Math.max(0, Math.round((settings.startWeightKg - latest) * 10) / 10) : 0,
    workouts: workoutDays.size,
    waterDays: [...checkins.water.entries()].filter(([, w]) => w.goal > 0 && w.count >= w.goal).map(([d]) => d),
    goodSleepDays: [...checkins.sleep.entries()].filter(([, h]) => Number.isFinite(h) && h >= 7).map(([d]) => d),
    breaths: breathe.length,
    cravingsBeaten: craving.filter((c) => c.data.outcome === "won").length,
    letters: letter.length,
    photos: photos.length,
    measures: measure.length,
    journal: journal.length,
    gratitude: gratitude.filter((g) => String(g.data.text ?? "").trim()).length,
    groomDays: groom.filter((g) => g.day && Array.isArray(g.data.done) && (g.data.done as unknown[]).length >= 3).length,
    bestStreak: Math.max(0, ...[...doneDays.values()].map((s) => longestRun(s))),
    challengesWon: challengesWon(challenge),
    speechRuns: speech.reduce((a, e) => a + (Array.isArray(e.data.runs) ? e.data.runs.length : 0), 0),
    worriesLetGo: worryGone?.length ?? 0,
    danceMin: (dance ?? []).reduce((a, d) => a + (Number(d.data.min) || 0), 0),
    postureStands: posture?.length ?? 0,
    waterGlasses: [...checkins.water.values()].reduce((a, w) => a + (Number.isFinite(w.count) && w.count > 0 ? w.count : 0), 0),
    sleepAvg: sleeps.length ? sleeps.reduce((a, b) => a + b, 0) / sleeps.length : null,
    breathMin: breathe.reduce((a, b) => a + (Number(b.data.minutes) || 0), 0),
    days: loggedDays.size,
  };
}

/** Counts what the medals ask for, and cheers a new one once. How they stand is `us/me/Shelf.tsx`. */
export function Nest(props: Ins) {
  const { t, lang } = useI18n();
  const prefs = usePrefs();
  const facts = useFacts(props);
  // The weekly challenge is gone, so its two are only for those who have them.
  const list = facts ? badgeList(facts).filter((b) => b.earned || !b.id.startsWith("chal")) : null;
  const earnedIds = list?.filter((b) => b.earned).map((b) => b.id).join(",") ?? "";

  // Celebrate each new badge once, the first time the nest sees it.
  useEffect(() => {
    if (!earnedIds) return;
    void (async () => {
      const fresh: string[] = [];
      for (const id of earnedIds.split(",")) if (await markSeen(`badge-${id}`)) fresh.push(id);
      if (!fresh.length) return;
      if (!prefs.quiet) {
        vibrate("done");
        falconReact("all");
      }
      const names = fresh.map((id) => t(`badge.${id}` as Key));
      toast(
        "🏅",
        fresh.length === 1 ? t("badge.new", { name: names[0] }) : t("badge.newMany", { n: fresh.length, names: names.slice(0, 3).join(lang === "ar" ? "، " : ", ") }),
        3600,
      );
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [earnedIds]);

  return list && <Medals list={list} />;
}

/** The journey so far, told in big numbers. Turns into the full year in review on the wedding day. */
export function YearCard(props: Ins) {
  const { t, lang } = useI18n();
  const facts = useFacts(props);
  const role = usePrefs().role;
  const paired = useDuo().phase === "paired";
  const promises = useEntries("promise");
  const [sharing, setSharing] = useState(false);
  const promise = [...(promises ?? [])].sort((a, b) => b.id.localeCompare(a.id))[0]?.data.text as string | undefined;
  if (!facts) return null;
  const { settings, today } = props;
  const since = settings.journeyStart;
  const done = daysBetween(today, settings.weddingDate) <= 0;
  const summaryLine = formatYearSummaryText({
    days: facts.days,
    lostKg: facts.lostKg,
    workouts: facts.workouts,
    waterGlasses: facts.waterGlasses,
    bestStreak: facts.bestStreak,
    lang,
  });
  const stats: { v: string; k: Key; icon: IconName; hue: string }[] = [
    { v: String(facts.days), k: "yr.days", icon: "calendar", hue: "var(--p-mine)" },
    { v: facts.lostKg ? facts.lostKg.toFixed(1) : "0", k: "yr.kg", icon: "scale", hue: "var(--v-weight)" },
    { v: String(facts.workouts), k: "yr.workouts", icon: "dumbbell", hue: "var(--p-gym)" },
    { v: String(facts.waterGlasses), k: "yr.water", icon: "drop", hue: "var(--p-water)" },
    { v: facts.sleepAvg != null ? facts.sleepAvg.toFixed(1) : "–", k: "yr.sleep", icon: "moon", hue: "var(--p-sleep)" },
    { v: String(facts.bestStreak), k: "yr.streak", icon: "flame", hue: "var(--v-mood)" },
    // These two only once there is something to tell.
    ...(facts.cravingsBeaten ? [{ v: String(facts.cravingsBeaten), k: "yr.cravings" as Key, icon: "cookie" as IconName, hue: "var(--v-cup)" }] : []),
    ...(facts.breathMin ? [{ v: String(facts.breathMin), k: "yr.breath" as Key, icon: "wind" as IconName, hue: "var(--v-stand)" }] : []),
  ];
  return (
    <section className="u v-year st-paper" data-paper>
      <header>
        <span className="u-grow"><small>{done ? t("yr.kickerDone") : t("yr.kicker")}</small><h2 className="u-h">{t("yr.title", { date: formatDay(since, { day: "numeric", month: "long" }) })}</h2></span>
        <Bean role={role} face={done ? "love" : "star"} size={96} bust touch />
      </header>
      <dl>
        {stats.map((s) => <div key={s.k} style={{ "--hue": s.hue } as CSSProperties}><i aria-hidden><Icon name={s.icon} className="size-5" /></i><dd className="u-num" dir="ltr">{s.v}</dd><dt>{t(s.k)}</dt></div>)}
      </dl>
      {promise && (
        <p className="newyear-promise mt-4">
          <span className="block text-[0.75rem] font-semibold opacity-75">{t("ny.yours")}</span>
          <span className="block text-[0.9375rem] font-bold">{quote(promise, lang)}</span>
        </p>
      )}
      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="button"
          className="st-chip-btn"
          data-paper
          onClick={() => {
            vibrate("tap");
            if (!navigator.clipboard?.writeText) {
              toast("⚠️", t("share.failed"));
              return;
            }
            void navigator.clipboard.writeText(summaryLine).then(
              () => toast("📋", lang === "ar" ? "تم نسخ الملخص" : "Summary copied"),
              () => toast("⚠️", t("share.failed")),
            );
          }}
        >
          {lang === "ar" ? "📋 انسخ الملخص" : "📋 Copy summary"}
        </button>
        {paired && (
          <button
            type="button"
            className="st-chip-btn"
            data-paper
            disabled={sharing}
            onClick={() => {
              if (sharing) return;
              setSharing(true);
              vibrate("confirm");
              void post({ kind: "text", body: summaryLine })
                .then(() => toast("✨", lang === "ar" ? "انرسل الملخص للشات" : "Shared to chat"))
                .catch(() => toast("⚠️", t("share.failed")))
                .finally(() => setSharing(false));
            }}
          >
            {lang === "ar" ? "💬 شارك بالشات" : "💬 Share to chat"}
          </button>
        )}
      </div>
    </section>
  );
}
