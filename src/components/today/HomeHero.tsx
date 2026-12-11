"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import type { Settings } from "@/lib/db";
import { daysBetween, DEFAULT_TZ, formatDay, type Day } from "@/lib/dates";
import { COUNT_UNITS, countIn, falconOutfit, isFinalWeek, weightPlan } from "@/lib/journey";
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

export type Sky = "dawn" | "day" | "dusk" | "night";

/** The sky follows the clock: a warm horizon at dawn and dusk, blue by day, stars at night. */
export function skyAt(hour: number): Sky {
  if (hour >= 5 && hour < 8) return "dawn";
  if (hour >= 8 && hour < 16) return "day";
  if (hour >= 16 && hour < 19) return "dusk";
  return "night";
}

/** Where the sun (6 to 18) or the moon (18 to 6) sits on its arc, in percent of the scene. */
export function bodyAt(hour: number, minute = 30): { sun: boolean; x: number; y: number } {
  const h = hour + minute / 60;
  const sun = h >= 6 && h < 18;
  const t = sun ? (h - 6) / 12 : ((h + 6) % 24) / 12;
  return { sun, x: 10 + 80 * t, y: 74 - 38 * Math.sin(Math.PI * t) };
}

/** One star per item on today's list, on an arc over Saqr. Pure, so it can be tested. */
export function constellation(n: number): { x: number; y: number }[] {
  return Array.from({ length: n }, (_, i) => {
    const t = n === 1 ? 0.5 : i / (n - 1);
    const jitter = ((i * 37) % 11) - 5;
    return { x: Math.round(24 + 312 * t), y: Math.round(96 - 70 * Math.sin(Math.PI * t) + jitter) };
  });
}

/**
 * The top of Today: a living sky. It follows the clock, lights one star for each thing
 * you finish, glows warmer as the day fills up, and Saqr sits on the horizon reacting to you.
 */
export function HomeHero({
  settings,
  prefs,
  today,
  hour,
  score,
  latestKg,
  greeting,
  dateLabel,
  stars = [],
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
  /** Kept for older callers; the sky shows progress as stars now. */
  ring?: ReactNode;
  /** One entry per item on today's list: true once it's done. */
  stars?: boolean[];
  /** Last night's hours, if logged. */
  sleep?: number | null;
  /** Today's water count. */
  water?: number;
  /** Days since the last weigh-in, null with none. */
  sinceWeigh?: number | null;
}) {
  const { t, lang, dir } = useI18n();
  const left = daysBetween(today, settings.weddingDate);
  const span = Math.max(1, daysBetween(settings.journeyStart, settings.weddingDate));
  const pct = Math.min(100, Math.max(0, (daysBetween(settings.journeyStart, today) / span) * 100));
  const final = isFinalWeek(left, prefs.finalWeek);
  const plan = weightPlan({
    startKg: settings.startWeightKg,
    startDay: settings.journeyStart,
    goalKg: settings.goalWeightKg,
    today,
    wedding: settings.weddingDate,
    currentKg: latestKg ?? null,
  });
  const sky = skyAt(hour);
  const [minute, setMinute] = useState(30);
  useEffect(() => {
    // The sun moves with the real clock, checked once a minute (no animation loop).
    const tick = () => setMinute(new Date().getMinutes());
    tick();
    const id = window.setInterval(tick, 60_000);
    return () => window.clearInterval(id);
  }, []);
  const body = bodyAt(hour, minute);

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

  // Saqr's only loop (his breathing) stops while the sky is scrolled away or the app is hidden.
  const scene = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = scene.current;
    if (!el || typeof IntersectionObserver === "undefined" || typeof el.toggleAttribute !== "function") return;
    let seen = true;
    const sync = () => el.toggleAttribute("data-away", !seen || document.hidden);
    const io = new IntersectionObserver(([e]) => {
      seen = e.isIntersecting;
      sync();
    });
    io.observe(el);
    document.addEventListener("visibilitychange", sync);
    return () => {
      io.disconnect();
      document.removeEventListener("visibilitychange", sync);
    };
  }, []);

  // Drag a finger across the sky and Saqr leans to watch it.
  const saqr = useRef<HTMLDivElement>(null);
  const frame = useRef(0);
  const lean = (clientX: number | null) => {
    const el = saqr.current;
    if (!el) return;
    cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => {
      if (clientX == null) {
        el.style.setProperty("--lean", "0deg");
        return;
      }
      const r = el.getBoundingClientRect();
      const off = (clientX - (r.left + r.width / 2)) / Math.max(1, window.innerWidth / 2);
      el.style.setProperty("--lean", `${Math.max(-1, Math.min(1, off)) * 12}deg`);
    });
  };

  // Hold the big number to open the live countdown.
  const holdTimer = useRef<number | undefined>(undefined);
  const held = useRef(false);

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

  const points = constellation(stars.length);
  const litCount = stars.filter(Boolean).length;
  // The scene is drawn left to right; in Arabic the first star sits on the right.
  const px = (x: number) => (dir === "rtl" ? 360 - x : x);

  return (
    <section
      ref={scene}
      className="sky relative overflow-hidden"
      data-sky={sky}
      style={{ "--glow": String(Math.min(1, Math.max(0, score))) } as CSSProperties}
      onPointerMove={(e) => e.buttons && e.pointerType !== "mouse" && lean(e.clientX)}
      onPointerUp={() => lean(null)}
      onPointerCancel={() => lean(null)}
      onPointerLeave={() => lean(null)}
    >
      <span className="sky-stars" aria-hidden />
      <span className="sky-rays" aria-hidden />
      <span className="sky-glow-day" aria-hidden />
      <span
        className={body.sun ? "sky-sun" : "sky-moon-disc"}
        style={{ insetInlineStart: `${dir === "rtl" ? 100 - body.x : body.x}%`, top: `${body.y}%` }}
        aria-hidden
      />
      {poster && <CountdownPoster wedding={settings.weddingDate} tz={settings.timezone || DEFAULT_TZ} prefs={prefs} onClose={() => setPoster(false)} />}

      <div className="relative z-[2]">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="banner-kicker">
              {dateLabel}
              {hijriDay && <span className="opacity-75"> · {hijriDay}</span>}
            </p>
            <p className="sky-greet mt-1">{greeting}</p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {left > 0 && (
              <button
                type="button"
                className="scene-btn press grid size-11 place-items-center rounded-full text-lg font-bold text-white"
                aria-label={t("share.btn")}
                onClick={async () => {
                  vibrate("tap");
                  const date = formatDay(settings.weddingDate, { day: "numeric", month: "long", year: "numeric" });
                  const r = await shareCountdown(shareCardText(left, date, lang, prefs.falconName));
                  if (r === "saved") toast("🖼️", t("share.saved"));
                  else if (r === "failed") toast("⚠️", t("share.failed"));
                }}
              >
                <span aria-hidden>↗</span>
              </button>
            )}
            <GearLink />
          </div>
        </div>

        <div className="sky-copy mt-4">
          {unit ? (
            <button
              type="button"
              className="count-btn block text-start"
              aria-label={t("hero.unitTap")}
              onPointerDown={() => {
                held.current = false;
                window.clearTimeout(holdTimer.current);
                holdTimer.current = window.setTimeout(() => {
                  held.current = true;
                  vibrate("confirm");
                  setPoster(true);
                }, 550);
              }}
              onPointerUp={() => window.clearTimeout(holdTimer.current)}
              onPointerCancel={() => window.clearTimeout(holdTimer.current)}
              onPointerLeave={() => window.clearTimeout(holdTimer.current)}
              onContextMenu={(e) => e.preventDefault()}
              onClick={() => {
                if (held.current) return;
                vibrate("tick");
                setUnitIdx((i) => i + 1);
              }}
            >
              <span className="reel-line">
                <span key={big + countUnit} className="hero-count figure gold-text digit-roll block" data-long={big.length > 3 ? "1" : undefined}>
                  {big}
                </span>
              </span>
              <span className="hero-unit mt-2 flex items-center gap-2">
                {unit}
                <span className="unit-dots" aria-hidden>
                  {COUNT_UNITS.map((u) => (
                    <i key={u} data-on={u === countUnit ? "1" : "0"} />
                  ))}
                </span>
              </span>
            </button>
          ) : (
            <p key={big} className="hero-count figure gold-text digit-roll" data-word="1">
              {big}
            </p>
          )}
          {left > 0 && (
            <button type="button" className="sr-only" onClick={() => setPoster(true)}>
              {t("poster.open")}
            </button>
          )}
          {left >= 0 &&
            (plan ? (
              <p className="mt-3 flex flex-wrap items-center gap-2">
                <span className={`sky-chip ${plan.status === "behind" ? "text-[#ffc58a]" : "text-[#ffe39b]"}`}>
                  {plan.reached ? "✓" : plan.status === "ahead" ? "▲" : plan.status === "behind" ? "▼" : "●"}{" "}
                  {plan.reached ? `${plan.currentKg.toFixed(1)} ${t("unit.kg")}` : t("plan.weekVal", { n: plan.weekTargetKg.toFixed(1) })}
                  <span className="opacity-70">· {t(plan.status === "ahead" ? "plan.ahead" : plan.status === "behind" ? "plan.behind" : "plan.on")}</span>
                </span>
                {plan.tooFast && !plan.reached && <span className="sky-chip text-[#ffc58a]">{t("plan.fast")}</span>}
              </p>
            ) : (
              <Link href="/settings" className="sky-chip press mt-3 inline-flex text-[#ffe39b]">
                ⚖️ {t("plan.set")}
              </Link>
            ))}
        </div>
      </div>

      {/* The scene: today's constellation, Saqr on the horizon, the land. */}
      <div className="sky-scene">
        {stars.length > 0 && (
          <svg className="sky-constellation" viewBox="0 0 360 130" role="img" aria-label={`${litCount}/${stars.length}`}>
            {points.map((p, i) => {
              const q = points[i + 1];
              if (!q || !stars[i] || !stars[i + 1]) return null;
              return <line key={`l${i}`} className="cline" x1={px(p.x)} y1={p.y} x2={px(q.x)} y2={q.y} />;
            })}
            {points.map((p, i) => (
              <g key={i} className="cstar" data-lit={stars[i] ? "1" : "0"} transform={`translate(${px(p.x)} ${p.y})`}>
                <circle className="cstar-halo" r="9" />
                <circle className="cstar-core" r="3.4" />
              </g>
            ))}
          </svg>
        )}
        <svg className="sky-land" viewBox="0 0 400 80" preserveAspectRatio="none" aria-hidden>
          <path d="M0 52 Q60 30 130 46 T260 40 T400 48 V80 H0Z" className="land-far" />
          <path d="M0 64 Q90 48 190 60 T400 58 V80 H0Z" className="land-near" />
          {/* palms */}
          <g className="land-near">
            <path d="M48 62 q2 -16 -2 -30 h3 q3 14 2 30z" />
            <path d="M47 33 q-12 -4 -20 4 q10 -2 19 -1z M48 32 q10 -8 22 -3 q-12 0 -20 4z M47 33 q-6 -9 -16 -9 q9 3 14 10z M48 32 q6 -10 16 -9 q-9 3 -14 10z" />
            <path d="M352 60 q1 -12 -1 -22 h2.5 q2 10 1 22z" />
            <path d="M351 39 q-9 -3 -15 3 q8 -2 14 -1z M352 38 q8 -6 17 -2 q-9 0 -15 3z M351 39 q-4 -7 -12 -7 q7 2 10 8z" />
          </g>
        </svg>
        <div ref={saqr} className="saqr" id="saqr">
          <span className="saqr-rim" aria-hidden />
          <span className="saqr-ground" aria-hidden />
          <p key={text} className="bubble sky-bubble text-[15px] leading-snug font-semibold" role="status">
            {text}
          </p>
          <button
            type="button"
            className="saqr-btn"
            aria-label={t("falcon.aria")}
            onPointerDown={(e) => lean(e.clientX)}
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
              <Falcon mood={mood} outfit={falconOutfit(left)} size={150} hop={react?.hop ?? 0} hat={prefs.accessory} />
            </span>
          </button>
        </div>
      </div>

      <div
        className="sky-journey"
        role="progressbar"
        aria-label={t("wedding.aria")}
        aria-valuetext={t("wedding.pct", { n: Math.round(pct) })}
        aria-valuenow={Math.round(pct)}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <span style={{ transform: `scaleX(${Math.max(pct, 2) / 100})` }} />
      </div>
    </section>
  );
}
