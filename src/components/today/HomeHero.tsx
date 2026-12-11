"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Settings } from "@/lib/db";
import { daysBetween, formatDay, type Day } from "@/lib/dates";
import { falconOutfit, isFinalWeek, milestoneMarks, weightPlan } from "@/lib/journey";
import { FALCON_EVENT, falconLine, falconMood, reactionFor, type Reaction } from "@/lib/mascot";
import type { Prefs } from "@/lib/prefs";
import { useI18n } from "@/lib/useI18n";
import { Falcon, type FalconMood } from "../mascot/Falcon";
import { GearLink } from "../ui";

interface Bubble {
  mood: FalconMood;
  text: string;
  hop: number;
}

/** The top of Today: the date, the countdown, the falcon, the road, and the weight plan. */
export function HomeHero({
  settings,
  prefs,
  today,
  hour,
  score,
  latestKg,
  greeting,
  dateLabel,
  ring,
}: {
  settings: Settings;
  prefs: Prefs;
  today: Day;
  hour: number;
  /** Share of today's list done, 0..1. */
  score: number;
  latestKg?: number;
  greeting: string;
  dateLabel: string;
  ring: ReactNode;
}) {
  const { t, lang } = useI18n();
  const left = daysBetween(today, settings.weddingDate);
  const span = Math.max(1, daysBetween(settings.journeyStart, settings.weddingDate));
  const pct = Math.min(100, Math.max(0, (daysBetween(settings.journeyStart, today) / span) * 100));
  const marks = milestoneMarks(settings.journeyStart, settings.weddingDate);
  const final = isFinalWeek(left, prefs.finalWeek);
  const plan = weightPlan({
    startKg: settings.startWeightKg,
    startDay: settings.journeyStart,
    goalKg: settings.goalWeightKg,
    today,
    wedding: settings.weddingDate,
    currentKg: latestKg ?? null,
  });

  // The falcon's mood follows the day; a tap on something makes it react for a few seconds.
  const dayN = Number(today.replaceAll("-", ""));
  const base = falconMood({ score, hour, left });
  const [react, setReact] = useState<Bubble | null>(null);
  const hops = useRef(0);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => {
    const onReact = (e: Event) => {
      if (prefs.quiet) return;
      const kind = (e as CustomEvent<Reaction>).detail;
      hops.current += 1;
      const r = reactionFor(kind, lang, hops.current + dayN);
      setReact({ ...r, hop: hops.current });
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setReact(null), 3600);
    };
    window.addEventListener(FALCON_EVENT, onReact);
    return () => {
      window.removeEventListener(FALCON_EVENT, onReact);
      window.clearTimeout(timer.current);
    };
  }, [lang, dayN, prefs.quiet]);

  const mood = react?.mood ?? base;
  const text = react?.text ?? (final && left > 0 ? t("hero.finalWeek") : falconLine(base, lang, dayN));

  let big: string;
  let unit: string | null = null;
  if (left > 1) {
    big = String(left);
    unit = t("hero.daysTo");
  } else if (left === 1) big = t("wedding.tomorrow");
  else if (left === 0) big = t("wedding.today");
  else big = t("wedding.married");

  const gap = plan ? plan.deltaKg : 0;
  const planTone = plan?.status === "behind" ? "text-[#ffd9a8]" : "text-[#b9f3dc]";

  return (
    <section className="banner banner-bleed relative overflow-hidden">
      <div className="hero-in">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="banner-kicker">{dateLabel}</p>
            <p className="mt-1 text-[1.9rem] leading-none font-extrabold tracking-tight">{greeting}</p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {ring}
            <GearLink className="self-start" />
          </div>
        </div>

        <div className="mt-4 flex items-center gap-3">
          <div className="falcon-perch shrink-0" aria-label={t("falcon.aria")}>
            <Falcon mood={mood} outfit={falconOutfit(left)} size={96} hop={react?.hop ?? 0} />
          </div>
          <p key={text} className="bubble min-w-0 flex-1 text-[15px] leading-snug font-semibold" role="status">
            {text}
          </p>
        </div>

        <div className="mt-4 flex items-end justify-between gap-3">
          <div className="min-w-0">
            <p className="figure text-[3.4rem] leading-[0.95] font-extrabold tracking-tight">{big}</p>
            {unit && <p className="banner-sub mt-1 text-[15px] font-semibold">{unit}</p>}
            {left > 1 && (
              <p className="banner-meta tabular mt-0.5 text-sm">
                {t("hero.weeks", {
                  weeks: Math.floor(left / 7),
                  days: left % 7,
                  date: formatDay(settings.weddingDate, { day: "numeric", month: "short", year: "numeric" }),
                })}
              </p>
            )}
          </div>
          <span className="pb-1 text-4xl" aria-hidden>
            💍
          </span>
        </div>

        <div className="mt-4">
          <div
            className="banner-track relative"
            role="progressbar"
            aria-label={t("wedding.aria")}
            aria-valuenow={Math.round(pct)}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div className="banner-fill" style={{ width: `${Math.max(pct, 2)}%` }} />
            {marks.map((m) => (
              <span key={m.m} className="road-tick" style={{ insetInlineStart: `${m.pct}%` }} data-passed={pct >= m.pct ? "1" : "0"} />
            ))}
          </div>
          <div className="banner-meta tabular mt-2 flex justify-between gap-3 text-sm">
            <span>{pct < 1 ? t("wedding.dayOne", { n: daysBetween(settings.journeyStart, today) + 1 }) : t("wedding.pct", { n: Math.round(pct) })}</span>
          </div>
        </div>

        {left >= 0 && (
          <div className="glass mt-3">
            {plan ? (
              <>
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="banner-kicker text-[12px]">{plan.reached ? t("plan.goal", { n: plan.goalKg }) : t("plan.week")}</p>
                    <p className="figure text-2xl leading-tight font-extrabold">
                      {plan.reached ? `${plan.currentKg.toFixed(1)} kg` : t("plan.weekVal", { n: plan.weekTargetKg.toFixed(1) })}
                    </p>
                  </div>
                  <span className={`chip ${planTone}`}>
                    {plan.reached ? "✓" : plan.status === "ahead" ? "▲" : plan.status === "behind" ? "▼" : "●"}{" "}
                    {t(plan.status === "ahead" ? "plan.ahead" : plan.status === "behind" ? "plan.behind" : "plan.on")}
                  </span>
                </div>
                <p className="banner-meta mt-1.5 text-[13px] leading-snug">
                  {plan.reached
                    ? t("plan.reached")
                    : plan.tooFast
                      ? t("plan.fast")
                      : plan.status === "behind"
                        ? t("plan.behindHint", { n: Math.abs(gap).toFixed(1) })
                        : plan.status === "ahead"
                          ? t("plan.aheadHint", { n: Math.abs(gap).toFixed(1) })
                          : t("plan.onHint", { goal: plan.goalKg })}
                </p>
              </>
            ) : (
              <Link href="/settings" className="press flex items-center justify-between gap-3">
                <span className="min-w-0">
                  <span className="block text-[15px] font-bold">{t("plan.set")}</span>
                  <span className="banner-meta block text-[13px]">{t("plan.setSub")}</span>
                </span>
                <span aria-hidden className="text-xl">⚖️</span>
              </Link>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
