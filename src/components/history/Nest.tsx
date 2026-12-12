"use client";

import { useEffect, useState } from "react";
import { badgeList, longestRun, type Badge, type BadgeFacts } from "@/lib/badges";
import { challengesWon } from "@/lib/challenge";
import type { Settings, WeightLog } from "@/lib/db";
import { daysBetween, formatDay, type Day } from "@/lib/dates";
import { markSeen } from "@/lib/entries";
import { vibrate } from "@/lib/haptics";
import { useCheckins, useEntries, usePrefs } from "@/lib/hooks";
import { quote, type Key } from "@/lib/i18n";
import { falconReact } from "@/lib/mascot";
import { usePhotos } from "@/lib/photos";
import { toast } from "@/lib/toast";
import { useI18n } from "@/lib/useI18n";
import { Falcon } from "../mascot/Falcon";
import { Card, CardTitle } from "../ui";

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
  const sleeps = [...checkins.sleep.values()];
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
    goodSleepDays: [...checkins.sleep.entries()].filter(([, h]) => h >= 7).map(([d]) => d),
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
    waterGlasses: [...checkins.water.values()].reduce((a, w) => a + w.count, 0),
    sleepAvg: sleeps.length ? sleeps.reduce((a, b) => a + b, 0) / sleeps.length : null,
    breathMin: breathe.reduce((a, b) => a + (Number(b.data.minutes) || 0), 0),
    days: loggedDays.size,
  };
}

function Medal({ b, onTap, label }: { b: Badge; onTap: () => void; label: string }) {
  const R = 27;
  const C = 2 * Math.PI * R;
  const frac = b.have / b.target;
  return (
    <button onClick={onTap} className={`medal press ${b.earned ? "earned" : ""}`} aria-label={label}>
      <svg viewBox="0 0 64 64" className="absolute inset-0 size-full -rotate-90" aria-hidden>
        <circle cx="32" cy="32" r={R} className="medal-track" />
        {!b.earned && frac > 0 && <circle cx="32" cy="32" r={R} className="medal-arc" strokeDasharray={C} strokeDashoffset={C * (1 - frac)} />}
      </svg>
      <span className="relative text-[1.6rem]" aria-hidden>
        {b.emoji}
      </span>
    </button>
  );
}

/** The falcon's nest: badges earned on the way, and what's next. */
export function Nest(props: Ins) {
  const { t, lang } = useI18n();
  const prefs = usePrefs();
  const facts = useFacts(props);
  const [pick, setPick] = useState<string | null>(null);
  const list = facts ? badgeList(facts) : null;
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

  if (!list) return null;
  const earned = list.filter((b) => b.earned).length;
  const chosen = list.find((b) => b.id === pick);
  return (
    <Card>
      <CardTitle icon="🪺" tone="gold" sub={t("nest.sub", { n: earned, total: list.length })}>
        {t("nest.title", { name: prefs.falconName.trim() || t("falcon.name") })}
      </CardTitle>
      <div className="grid grid-cols-5 gap-2">
        {list.map((b) => (
          <Medal
            key={b.id}
            b={b}
            label={t(`badge.${b.id}` as Key)}
            onTap={() => {
              vibrate("tick");
              setPick(pick === b.id ? null : b.id);
            }}
          />
        ))}
      </div>
      {chosen && (
        <div key={chosen.id} className="animate-rise mt-3 flex items-center gap-3 rounded-2xl bg-sunken p-3">
          <span className="text-3xl" aria-hidden>{chosen.emoji}</span>
          <span className="min-w-0 flex-1">
            <span className="block font-bold">{t(`badge.${chosen.id}` as Key)}</span>
            <span className="block text-[0.8125rem] text-ink-2">{t(`badge.${chosen.id}.how` as Key)}</span>
          </span>
          <span className={`figure text-[0.9375rem] ${chosen.earned ? "text-gold" : "text-ink-3"}`}>
            {chosen.earned ? "✓" : `${Number.isInteger(chosen.have) ? chosen.have : chosen.have.toFixed(1)}/${chosen.target}`}
          </span>
        </div>
      )}
    </Card>
  );
}

/** The journey so far, told in big numbers. Turns into the full year in review on the wedding day. */
export function YearCard(props: Ins) {
  const { t, lang } = useI18n();
  const facts = useFacts(props);
  const promise = useEntries("promise")?.[0]?.data.text as string | undefined;
  if (!facts) return null;
  const { settings, today } = props;
  const since = settings.journeyStart;
  const done = daysBetween(today, settings.weddingDate) <= 0;
  const stats: { v: string; k: Key }[] = [
    { v: String(facts.days), k: "yr.days" },
    { v: facts.lostKg ? facts.lostKg.toFixed(1) : "0", k: "yr.kg" },
    { v: String(facts.workouts), k: "yr.workouts" },
    { v: String(facts.waterGlasses), k: "yr.water" },
    { v: facts.sleepAvg != null ? facts.sleepAvg.toFixed(1) : "–", k: "yr.sleep" },
    { v: String(facts.cravingsBeaten), k: "yr.cravings" },
    { v: String(facts.breathMin), k: "yr.breath" },
    { v: String(facts.bestStreak), k: "yr.streak" },
  ];
  return (
    <section className="banner night overflow-hidden rounded-[var(--radius-card)] p-5">
      <div className="flex items-center gap-3">
        <Falcon mood={done ? "cheer" : "proud"} size={64} outfit={done ? "groom" : "none"} />
        <div className="min-w-0">
          <p className="banner-kicker">{done ? t("yr.kickerDone") : t("yr.kicker")}</p>
          <h2 className="text-[1.35rem] leading-tight font-extrabold">{t("yr.title", { date: formatDay(since, { day: "numeric", month: "long" }) })}</h2>
        </div>
      </div>
      <dl className="mt-4 grid grid-cols-4 gap-x-2 gap-y-4">
        {stats.map((s, i) => (
          <div key={s.k} className="animate-rise text-center" style={{ animationDelay: `${i * 70}ms` }}>
            <dd className="figure gold-text text-[1.7rem] leading-none">{s.v}</dd>
            <dt className="mt-1 text-[0.6875rem] leading-tight font-semibold text-hero-ink/70">{t(s.k)}</dt>
          </div>
        ))}
      </dl>
      {promise && (
        <p className="newyear-promise mt-4">
          <span className="block text-[0.75rem] font-semibold opacity-75">{t("ny.yours")}</span>
          <span className="block text-[0.9375rem] font-bold">{quote(promise, lang)}</span>
        </p>
      )}
    </section>
  );
}
