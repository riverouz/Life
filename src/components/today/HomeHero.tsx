"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Settings } from "@/lib/db";
import { daysBetween, DEFAULT_TZ, formatDay, zonedTime, type Day } from "@/lib/dates";
import { COUNT_UNITS, countIn, falconOutfit, isFinalWeek, milestoneMarks, nextMilestone, weightPlan } from "@/lib/journey";
import { vibrate } from "@/lib/haptics";
import { countWords, type Key } from "@/lib/i18n";
import { hijriShort, occasionOf } from "@/lib/hijri";
import { FALCON_EVENT, falconLine, falconMood, falconReact, heroNudge, reactionFor, type Reaction } from "@/lib/mascot";
import type { Prefs } from "@/lib/prefs";
import { useI18n } from "@/lib/useI18n";
import { shareCardText, shareCountdown } from "@/lib/shareCard";
import { toast } from "@/lib/toast";
import { Falcon, type FalconMood } from "../mascot/Falcon";
import { GearLink } from "../ui";
import { useEntries } from "@/lib/hooks";
import { CountdownPoster } from "./Poster";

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
  sleep = null,
  water = 0,
  sinceWeigh = null,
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
  /** Last night's hours, if logged. */
  sleep?: number | null;
  /** Today's water count. */
  water?: number;
  /** Days since the last weigh-in, null with none. */
  sinceWeigh?: number | null;
}) {
  const { t, lang } = useI18n();
  const left = daysBetween(today, settings.weddingDate);
  const span = Math.max(1, daysBetween(settings.journeyStart, settings.weddingDate));
  const pct = Math.min(100, Math.max(0, (daysBetween(settings.journeyStart, today) / span) * 100));
  const marks = milestoneMarks(settings.journeyStart, settings.weddingDate);
  const next = nextMilestone(left);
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
  const fasting = prefs.ramadan || occasionOf(today) === "ramadan";
  const base = falconMood({ score, hour, left });
  const [react, setReact] = useState<Bubble | null>(null);
  const [unitIdx, setUnitIdx] = useState(0);
  const [poster, setPoster] = useState(false);
  // Seven quick taps on Saqr and he does a barrel roll.
  const taps = useRef<number[]>([]);
  const [roll, setRoll] = useState(0);
  // The first open of the day, Saqr flies in to his perch.
  const flyKey = `life-flyin-${today}`;
  const [flyIn] = useState(() => {
    try {
      return !prefs.quiet && localStorage.getItem(flyKey) !== "1";
    } catch {
      return false;
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem(flyKey, "1");
    } catch {}
  }, [flyKey]);
  const hops = useRef(0);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => {
    const onReact = (e: Event) => {
      if (prefs.quiet) return;
      const kind = (e as CustomEvent<Reaction>).detail;
      hops.current += 1;
      const r = reactionFor(kind, lang, hops.current + dayN, fasting);
      setReact({ ...r, hop: hops.current });
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setReact(null), 3600);
    };
    window.addEventListener(FALCON_EVENT, onReact);
    return () => {
      window.removeEventListener(FALCON_EVENT, onReact);
      window.clearTimeout(timer.current);
    };
  }, [lang, dayN, prefs.quiet, fasting]);

  const hijriDay = hijriShort(today, lang);
  const feastToday = useEntries("feast")?.some((e) => e.day === today) ?? false;
  const mood = react?.mood ?? base;
  const nudge = left > 0 ? heroNudge({ sleep, water, hour, sinceWeigh, month: Number(today.slice(5, 7)), goal: settings.waterGoal, fasting }) : null;
  const text =
    react?.text ??
    (final && left > 0 ? t("hero.finalWeek") : feastToday ? t("hero.feast") : nudge ? t(nudge) : falconLine(base, lang, dayN));

  let big: string;
  let unit: string | null = null;
  const perWeek = settings.workoutGoalDays >= 1 && settings.workoutGoalDays <= 7 ? settings.workoutGoalDays : 3;
  const countUnit = COUNT_UNITS[unitIdx % COUNT_UNITS.length];
  if (left > 1) {
    big = countUnit === "days" ? String(left) : String(countIn(countUnit, today, settings.weddingDate, perWeek));
    unit = countUnit === "days" ? t("hero.daysTo") : t(`hero.unit.${countUnit}` as Key, { n: perWeek });
  } else if (left === 1) big = t("wedding.tomorrow");
  else if (left === 0) big = t("wedding.today");
  else big = t("wedding.married");
  if (unit) {
    // The number and its word sit on separate lines, but still count together: 8 أسابيع, 15 أسبوع, 1 week.
    const joined = countWords(`${big} ${unit}`, lang);
    if (joined.startsWith(`${big} `)) unit = joined.slice(big.length + 1);
  }

  const gap = plan ? plan.deltaKg : 0;
  const planTone = plan?.status === "behind" ? "text-[#ffc58a]" : "text-[#ffe39b]";

  return (
    <section className="banner night banner-bleed relative overflow-hidden" data-sky={skyAt(hour)}>
      <span className="sky-glow" aria-hidden />
      {skyAt(hour) === "night" && <span className="sky-moon" aria-hidden />}
      <span className="shooting-star" aria-hidden />
      {poster && <CountdownPoster wedding={settings.weddingDate} tz={settings.timezone || DEFAULT_TZ} prefs={prefs} onClose={() => setPoster(false)} />}
      <div className="hero-in">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="banner-kicker">
              {dateLabel}
              {hijriDay && <span className="opacity-75"> · {hijriDay}</span>}
            </p>
            <p className="mt-1 text-[1.9rem] leading-none font-extrabold tracking-tight">{greeting}</p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {ring}
            <GearLink className="self-start" />
          </div>
        </div>

        <div className="mt-4 flex items-center gap-3">
          <button
            type="button"
            className="falcon-perch press shrink-0"
            aria-label={t("falcon.aria")}
            onClick={() => {
              vibrate("tap");
              const now = Date.now();
              taps.current = [...taps.current.filter((x) => now - x < 2500), now];
              if (taps.current.length >= 7 && !prefs.quiet) {
                taps.current = [];
                setRoll((n) => n + 1);
                hops.current += 1;
                setReact({ mood: "cheer", text: t("hero.roll"), hop: hops.current });
                window.clearTimeout(timer.current);
                timer.current = window.setTimeout(() => setReact(null), 3600);
                return;
              }
              falconReact("pet");
            }}
          >
            <span key={roll} className={roll ? "barrel-roll" : flyIn ? "fly-in" : undefined}>
              <Falcon mood={mood} outfit={falconOutfit(left)} size={104} hop={react?.hop ?? 0} hat={prefs.accessory} />
            </span>
          </button>
          <p key={text} className="bubble min-w-0 flex-1 text-[15px] leading-snug font-semibold" role="status">
            {text}
          </p>
        </div>

        <div className="mt-5 flex items-end justify-between gap-3">
          <div className="min-w-0">
            {unit && <p className="banner-kicker">{t("hero.countKicker")}</p>}
            {unit ? (
              <button
                type="button"
                className="block text-start"
                aria-label={t("hero.unitTap")}
                onClick={() => {
                  vibrate("tick");
                  setUnitIdx((i) => i + 1);
                }}
              >
                <span key={big + countUnit} className={`figure gold-text digit-roll mt-1 block leading-[0.85] font-extrabold tracking-[-0.05em] ${big.length > 3 ? "text-[4.4rem]" : "text-[5.6rem]"}`}>
                  {big}
                </span>
                <span className="mt-1 block text-[15px] font-bold text-[#ffe9b8]">
                  {unit}
                  <span className="unit-dots" aria-hidden>
                    {COUNT_UNITS.map((u) => (
                      <i key={u} data-on={u === countUnit ? "1" : "0"} />
                    ))}
                  </span>
                </span>
              </button>
            ) : (
              <p key={big} className="figure gold-text digit-roll mt-1 text-[3.2rem] leading-[0.85] font-extrabold tracking-[-0.05em]">
                {big}
              </p>
            )}
          </div>
          <div className="flex shrink-0 flex-col items-end gap-2 pb-1">
            <span className="ring-glow text-[2.6rem] leading-none" aria-hidden>
              💍
            </span>
            {left > 0 && (
              <button type="button" className="press" onClick={() => setPoster(true)} aria-label={t("poster.open")}>
                <Ticker wedding={settings.weddingDate} tz={settings.timezone || DEFAULT_TZ} />
              </button>
            )}
          </div>
        </div>
        <div className="mt-2 flex items-center justify-between gap-3">
          {left > 1 ? (
            <p className="banner-meta tabular text-[13px]">
              {t("hero.weeks", {
                weeks: Math.floor(left / 7),
                days: left % 7,
                date: formatDay(settings.weddingDate, { day: "numeric", month: "short", year: "numeric" }),
              })}
            </p>
          ) : left < 0 ? (
            <p className="banner-meta tabular text-[13px]">{t(left === -1 ? "hero.married1" : "hero.marriedN", { n: -left })}</p>
          ) : (
            <span />
          )}
          <button
            type="button"
            className="share-chip press"
            onClick={async () => {
              const date = formatDay(settings.weddingDate, { day: "numeric", month: "long", year: "numeric" });
              const r = await shareCountdown(shareCardText(left, date, lang, prefs.falconName));
              if (r === "saved") toast("🖼️", t("share.saved"));
              else if (r === "failed") toast("⚠️", t("share.failed"));
            }}
          >
            <span aria-hidden>↗</span> {t("share.btn")}
          </button>
        </div>

        <div className="mt-4">
          <div
            className="banner-track relative overflow-visible"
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
            <span className="road-ring" aria-hidden>💍</span>
          </div>
          <div className="banner-meta tabular mt-2.5 flex justify-between gap-3 text-[13px]">
            <span>{pct < 1 ? t("wedding.dayOne", { n: daysBetween(settings.journeyStart, today) + 1 }) : t("wedding.pct", { n: Math.round(pct) })}</span>
            {next && next.m > 0 && <span className="font-semibold text-[#ffe9b8]">{t("hero.nextMs", { m: next.m, n: next.inDays })}</span>}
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
                      {plan.reached ? `${plan.currentKg.toFixed(1)} ${t("unit.kg")}` : t("plan.weekVal", { n: plan.weekTargetKg.toFixed(1) })}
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

/** The hero sky follows the clock: a warm horizon at dawn and dusk, a sun glow by day, a moon at night. */
function skyAt(hour: number): "dawn" | "day" | "dusk" | "night" {
  if (hour >= 5 && hour < 8) return "dawn";
  if (hour >= 8 && hour < 16) return "day";
  if (hour >= 16 && hour < 19) return "dusk";
  return "night";
}

/** Hours, minutes and seconds to the wedding morning, ticking live. */
function Ticker({ wedding, tz }: { wedding: Day; tz: string }) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, []);
  if (now == null) return null;
  const ms = Math.max(0, zonedTime(wedding, "00:00", tz).getTime() - now);
  const h = Math.floor(ms / 3_600_000) % 24;
  const m = Math.floor(ms / 60_000) % 60;
  const sec = Math.floor(ms / 1000) % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return (
    <span className="glass-chip figure tabular rounded-full px-2.5 py-1 text-[13px] font-bold text-[#fff3cf]" dir="ltr" aria-hidden>
      {pad(h)}:{pad(m)}:<span key={sec} className="digit-roll">{pad(sec)}</span>
    </span>
  );
}
