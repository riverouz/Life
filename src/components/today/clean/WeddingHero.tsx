"use client";

import { useEffect, useRef, useState } from "react";
import type { Settings } from "@/lib/db";
import { daysBetween, DEFAULT_TZ } from "@/lib/dates";
import { COUNT_UNITS, countIn, isFinalWeek } from "@/lib/journey";
import { vibrate } from "@/lib/haptics";
import { countWords, type Key } from "@/lib/i18n";
import type { Hello } from "@/lib/mascot";
import type { Prefs } from "@/lib/prefs";
import { toast } from "@/lib/toast";
import { useI18n } from "@/lib/useI18n";
import { CountUp } from "../../cinema/CountUp";
import { Icon } from "../../Icon";
import { DayRings } from "./DayRings";
import { CountdownPoster } from "../Poster";
import type { Day } from "@/lib/dates";
import type { Readiness } from "@/lib/working";
import { ReadyPill } from "./Readiness";

/** The next open row on today's timeline, as the hero shows it. */
export interface HeroNext {
  key: string;
  emoji: string;
  title: string;
  time: string;
  late: boolean;
}

/** The countdown in the units you can tap through. Pure, so it can be tested. */
export function heroCount(left: number, unitIdx: number, today: Day, wedding: Day, perWeek: number) {
  const unit = COUNT_UNITS[((unitIdx % COUNT_UNITS.length) + COUNT_UNITS.length) % COUNT_UNITS.length];
  if (left <= 1) return { unit, big: null as string | null };
  return { unit, big: unit === "days" ? String(left) : String(countIn(unit, today, wedding, perWeek)) };
}

/**
 * The top of Today, as one white card you read at a glance: the countdown, today's ring,
 * the next thing on the timeline and the week's readiness. Tap the count to switch units,
 * hold it for the poster.
 */
export function WeddingHero({ settings, prefs, today, done, total, hello = null, ready = null, next = null, evening = null, sleep = null, water = null }: { settings: Settings; prefs: Prefs; today: Day; hour?: number; done: number; total: number; sleep?: number | null; water?: { n: number; goal: number } | null; hello?: Hello | null; ready?: Readiness | null; next?: HeroNext | null; evening?: { n: number; onOpen: () => void } | null }) {
  const { t, lang } = useI18n();
  const left = daysBetween(today, settings.weddingDate);
  const score = total ? done / total : 0;
  const complete = total > 0 && done >= total;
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

  // The day's one useful line (a streak, a welcome back, a nudge from your data) shows once per session as a toast.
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
    const show = window.setTimeout(() => toast("✨", text, 4200), 900);
    return () => window.clearTimeout(show);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [helloKey, today, prefs.quiet]);

  const holdTimer = useRef<number | undefined>(undefined);
  const held = useRef(false);
  const stopHold = () => window.clearTimeout(holdTimer.current);

  const goNext = () => {
    if (!next) return;
    vibrate("tap");
    const el = document.getElementById(`tl-${next.key}`) ?? document.querySelector(".task-supps") ?? document.querySelector(".tl-row");
    el?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  return (
    <section className="card hb" data-final={final ? "1" : undefined} aria-label={t("clean.weddingIn")}>
      {poster && <CountdownPoster wedding={settings.weddingDate} tz={settings.timezone || DEFAULT_TZ} prefs={prefs} onClose={() => setPoster(false)} />}

      <div className="hb-top">
        <div className="min-w-0 flex-1">
          {big && <p className="hb-kicker">{t(countUnit === "days" ? "clean.weddingIn" : "clean.before")}</p>}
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
              <span className="flex items-baseline gap-2">
                <span key={big + countUnit} className="hb-num figure tabular count-pop font-extrabold">
                  {/^\d+$/.test(big) ? <CountUp value={Number(big)} ms={900} /> : big}
                </span>
                <span className="hb-unit">{unit}</span>
              </span>
              <span className="wh-dots hb-dots mt-2" aria-hidden>
                {COUNT_UNITS.map((u) => (
                  <i key={u} data-on={u === countUnit ? "1" : "0"} />
                ))}
              </span>
            </button>
          ) : (
            <p className="hb-num wh-word figure mt-1 font-extrabold">{word}</p>
          )}
          {left > 0 && (
            <button type="button" className="sr-only" onClick={() => setPoster(true)}>
              {t("poster.open")}
            </button>
          )}
        </div>

        {/* Today's ring. Sparks from a finished row land here. */}
        <div className="hb-ring" id="saqr" data-done={complete ? "1" : undefined}>
          <DayRings
            size={100}
            label={[t("clean.of", { n: done, total }), sleep != null ? t("ring.sleep", { h: sleep }) : null, water ? t("ring.water", { n: water.n, goal: water.goal }) : null].filter(Boolean).join(", ")}
            rings={[
              { value: score, hue: complete ? "var(--c-food)" : "var(--accent)", label: "habits" },
              { value: sleep != null ? sleep / 8 : 0, hue: "var(--c-sleep)", label: "sleep" },
              { value: water && water.goal ? water.n / water.goal : 0, hue: "var(--c-water)", label: "water" },
            ]}
          >
            {complete ? (
              <Icon name="check" className="size-8 text-[var(--c-food)]" draw />
            ) : (
              <span className="text-center leading-none">
                <b className="block text-[1.25rem] font-extrabold tabular">
                  {done}
                  <span className="text-[0.8125rem] font-semibold text-ink-3">/{total}</span>
                </b>
                <span className="mt-0.5 block text-[0.6875rem] font-semibold text-ink-3">{t("clean.today")}</span>
              </span>
            )}
          </DayRings>
          <p className="ring-key" aria-hidden>
            <span style={{ color: "var(--c-sleep)" }}><i />{sleep != null ? `${sleep}${t("ring.h")}` : "–"}</span>
            {water && <span style={{ color: "var(--c-water)" }}><i />{water.n}/{water.goal}</span>}
          </p>
        </div>
      </div>

      {complete ? (
        <div className="hb-row" data-tone="done">
          <span className="hb-ico" aria-hidden>
            <Icon name="check" className="size-5" />
          </span>
          <span className="min-w-0 flex-1 text-[0.9375rem] font-bold">{t("clean.allDone")}</span>
        </div>
      ) : evening ? (
        <button
          type="button"
          className="hb-row press"
          data-tone="evening"
          onClick={() => {
            vibrate("tap");
            evening.onOpen();
          }}
        >
          <span className="hb-ico" aria-hidden>
            🌙
          </span>
          <span className="min-w-0 flex-1 text-start">
            <span className="block text-[0.9375rem] font-bold text-ink">{t("eve.title")}</span>
            <span className="block text-[0.75rem] font-semibold text-ink-3">{countWords(t("eve.row", { n: evening.n }), lang)}</span>
          </span>
          <Icon name="chevronRight" className="hb-chev size-4 shrink-0 text-ink-3" />
        </button>
      ) : next ? (
        <button type="button" className="hb-row press" data-tone={next.late ? "late" : undefined} onClick={goNext}>
          <span className="hb-ico" aria-hidden>
            {next.emoji}
          </span>
          <span className="min-w-0 flex-1 text-start">
            <span className="block text-[0.75rem] font-semibold text-ink-3">
              {t(next.late ? "hb.late" : "hb.next")} · <time className="tabular" dateTime={next.time}>{next.time}</time>
            </span>
            <bdi className="block truncate text-[0.9375rem] font-bold text-ink">{next.title}</bdi>
          </span>
          <Icon name="chevronRight" className="hb-chev size-4 shrink-0 text-ink-3" />
        </button>
      ) : null}

      {final ? (
        <div className="hb-final" role="img" aria-label={`${t("hero.finalWeek")}. ${countWords(`${left} ${t("hero.days")}`, lang)}`}>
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
        left > 0 && ready && <ReadyPill ready={ready} row />
      )}
    </section>
  );
}
