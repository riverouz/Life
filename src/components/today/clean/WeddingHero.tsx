"use client";

import { useEffect, useRef, useState } from "react";
import type { Settings } from "@/lib/db";
import { daysBetween, DEFAULT_TZ } from "@/lib/dates";
import { COUNT_UNITS, countIn, falconOutfit, isFinalWeek } from "@/lib/journey";
import { vibrate } from "@/lib/haptics";
import { countWords, type Key } from "@/lib/i18n";
import { occasionOf } from "@/lib/hijri";
import { FALCON_EVENT, falconMood, falconReact, reactionFor, type Hello, type Reaction, type Say } from "@/lib/mascot";
import type { Prefs } from "@/lib/prefs";
import { useI18n } from "@/lib/useI18n";
import { Falcon, type FalconMood } from "../../mascot/Falcon";
import { CountUp } from "../../cinema/CountUp";
import { useAway } from "../../ui";
import { CountdownPoster } from "../Poster";
import { HeroArt, heroSkyAt } from "./HeroArt";
import type { Day } from "@/lib/dates";
import type { Readiness } from "@/lib/working";
import { ReadyPill } from "./Readiness";

/** The countdown in the units you can tap through. Pure, so it can be tested. */
export function heroCount(left: number, unitIdx: number, today: Day, wedding: Day, perWeek: number) {
  const unit = COUNT_UNITS[((unitIdx % COUNT_UNITS.length) + COUNT_UNITS.length) % COUNT_UNITS.length];
  if (left <= 1) return { unit, big: null as string | null };
  return { unit, big: unit === "days" ? String(left) : String(countIn(unit, today, wedding, perWeek)) };
}

/**
 * The top of Today: an illustrated garden wedding that follows the clock, the countdown
 * in big type, Saqr on the lawn, and how far along the journey you are.
 */
export function WeddingHero({ settings, prefs, today, hour, done, total, hello = null, ready = null }: { settings: Settings; prefs: Prefs; today: Day; hour: number; done: number; total: number; hello?: Hello | null; ready?: Readiness | null }) {
  const { t, lang, dir } = useI18n();
  const left = daysBetween(today, settings.weddingDate);
  const score = total ? done / total : 0;
  const complete = total > 0 && done >= total;
  const sky = heroSkyAt(hour);
  const perWeek = settings.workoutGoalDays >= 1 && settings.workoutGoalDays <= 7 ? settings.workoutGoalDays : 3;
  const [unitIdx, setUnitIdx] = useState(0);
  const [poster, setPoster] = useState(false);
  const { unit: countUnit, big } = heroCount(left, unitIdx, today, settings.weddingDate, perWeek);

  let unit: string | null = null;
  if (big) {
    unit = countUnit === "days" ? t("hero.days") : t(`hero.unit.${countUnit}` as Key, { n: perWeek });
    const joined = countWords(`${big} ${unit}`, lang);
    if (joined.startsWith(`${big} `)) unit = joined.slice(big.length + 1);
  }
  const final = left > 0 && isFinalWeek(left, prefs.finalWeek);
  const nights = Math.min(7, left);
  const word = left === 1 ? t("wedding.tomorrow") : left === 0 ? t("wedding.today") : left < 0 ? t("wedding.married") : null;

  // Saqr's face follows the day; a log anywhere makes him react for a moment.
  const dayN = Number(today.replaceAll("-", ""));
  const fasting = prefs.ramadan || occasionOf(today) === "ramadan";
  const base = falconMood({ score, hour, left });
  const [react, setReact] = useState<{ mood: FalconMood; text: string; hop: number } | null>(null);
  const hops = useRef(0);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => {
    const onReact = (e: Event) => {
      if (prefs.quiet) return;
      hops.current += 1;
      const detail = (e as CustomEvent<Reaction | Say>).detail;
      // His own lines (a run, the day closing) stay up a little longer than a quick reaction.
      const r = typeof detail === "string" ? reactionFor(detail, lang, hops.current + dayN, fasting) : { mood: detail.mood, text: countWords(t(detail.key, { n: detail.n ?? 0 }), lang) };
      setReact({ ...r, hop: hops.current });
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setReact(null), typeof detail === "string" ? 3200 : 4600);
    };
    window.addEventListener(FALCON_EVENT, onReact);
    return () => {
      window.removeEventListener(FALCON_EVENT, onReact);
      window.clearTimeout(timer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lang, dayN, prefs.quiet, fasting]);

  // Once a day (per app session), Saqr opens with what stands out: a streak, a welcome back,
  // a countdown mark or the day's nudge. It fades by itself; taps and logs take over.
  const helloKey = hello ? `${hello.key}:${hello.n ?? ""}` : "";
  useEffect(() => {
    if (!hello || prefs.quiet) return;
    const seenKey = `saqr-hello-${today}`;
    try {
      const seen: string[] = JSON.parse(sessionStorage.getItem(seenKey) || "[]");
      if (seen.includes(helloKey)) return;
      sessionStorage.setItem(seenKey, JSON.stringify([...seen, helloKey]));
    } catch {}
    const text = countWords(t(hello.key, { n: hello.n ?? 0 }), lang);
    const show = window.setTimeout(() => {
      hops.current += 1;
      setReact({ mood: hello.mood, text, hop: hops.current });
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setReact(null), 5200);
    }, 900);
    return () => window.clearTimeout(show);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [helloKey, today, prefs.quiet]);

  const heroRef = useRef<HTMLElement>(null);
  useAway(heroRef);
  const holdTimer = useRef<number | undefined>(undefined);
  const held = useRef(false);
  const stopHold = () => window.clearTimeout(holdTimer.current);

  return (
    <section ref={heroRef} className="wh" data-sky={sky} data-final={final ? "1" : undefined} aria-label={t("clean.weddingIn")}>
      <HeroArt sky={sky} rtl={dir === "rtl"} />
      {final && (
        <span className="wh-lights" aria-hidden>
          {Array.from({ length: 13 }, (_, i) => (
            <i key={i} style={{ "--i": i } as React.CSSProperties} />
          ))}
        </span>
      )}
      {poster && <CountdownPoster wedding={settings.weddingDate} tz={settings.timezone || DEFAULT_TZ} prefs={prefs} onClose={() => setPoster(false)} />}

      <div className="wh-copy">
        {big && <p className="wh-kicker">{t(countUnit === "days" ? "clean.weddingIn" : "clean.before")}</p>}
        {big ? (
          <button
            type="button"
            className="mt-1 block text-start"
            aria-label={t("hero.unitTap")}
            onPointerDown={() => {
              held.current = false;
              stopHold();
              holdTimer.current = window.setTimeout(() => {
                held.current = true;
                vibrate("confirm");
                setPoster(true);
              }, 550);
            }}
            onPointerUp={stopHold}
            onPointerCancel={stopHold}
            onPointerLeave={stopHold}
            onContextMenu={(e) => e.preventDefault()}
            onClick={() => {
              if (held.current) return;
              vibrate("tick");
              setUnitIdx((i) => i + 1);
            }}
          >
            <span key={big + countUnit} className="wh-num figure tabular count-pop block font-extrabold">
              {/^\d+$/.test(big) ? <CountUp value={Number(big)} ms={900} /> : big}
            </span>
            <span className="wh-unit mt-1 block">{unit}</span>
            <span className="wh-dots mt-2" aria-hidden>
              {COUNT_UNITS.map((u) => (
                <i key={u} data-on={u === countUnit ? "1" : "0"} />
              ))}
            </span>
          </button>
        ) : (
          <p className="wh-num wh-word figure mt-1 font-extrabold">{word}</p>
        )}
        {left > 0 && ready && <ReadyPill ready={ready} />}
        {left > 0 && (
          <button type="button" className="sr-only" onClick={() => setPoster(true)}>
            {t("poster.open")}
          </button>
        )}
      </div>

      <div className="wh-saqr" id="saqr">
        {react && (
          <p key={react.hop} className="wh-bubble" role="status">
            {react.text}
          </p>
        )}
        <button
          type="button"
          className="press"
          aria-label={t("falcon.aria")}
          onClick={() => {
            vibrate("tap");
            falconReact("pet");
          }}
        >
          <Falcon mood={react?.mood ?? base} outfit={falconOutfit(left)} size={96} hop={react?.hop ?? 0} hat={prefs.accessory} />
        </button>
      </div>

      {final ? (
        <div className="wh-foot wh-final" role="img" aria-label={`${t("hero.finalWeek")}. ${countWords(`${left} ${t("hero.days")}`, lang)}`}>
          <div className="mb-2 flex items-baseline justify-between gap-3">
            <span className="text-[0.8125rem] font-bold text-gold">{t("hero.finalWeek")}</span>
            {left <= 7 && <span className="text-[0.8125rem] font-bold tabular">{countWords(t("hero.nightsLeft", { n: left }), lang)}</span>}
          </div>
          <div className="wh-nights" aria-hidden>
            {Array.from({ length: 7 }, (_, i) => (
              <i key={i} data-s={i < 7 - nights ? "past" : i === 7 - nights ? "now" : "next"} />
            ))}
            <b>💍</b>
          </div>
        </div>
      ) : (
      <div
        className="wh-foot"
        data-done={complete ? "1" : undefined}
        role="progressbar"
        aria-label={t("clean.today")}
        aria-valuenow={done}
        aria-valuemin={0}
        aria-valuemax={total}
      >
        <div className="mb-2 flex items-baseline justify-between gap-3">
          <span className="text-[0.8125rem] font-semibold opacity-70">{t("clean.today")}</span>
          <span className="text-[0.8125rem] font-bold tabular">{complete ? t("clean.allDone") : t("clean.of", { n: done, total })}</span>
        </div>
        <div className="bar" style={{ "--bar": complete ? "var(--c-food)" : "var(--accent-grad, var(--accent))" } as React.CSSProperties}>
          <i style={{ "--v": String(Math.max(score, 0.02)) } as React.CSSProperties} />
        </div>
      </div>
      )}
    </section>
  );
}
