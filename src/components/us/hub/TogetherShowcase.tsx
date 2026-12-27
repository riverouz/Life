"use client";
import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { daysBetween } from "@/lib/dates";
import { parseJarNotes, type JarNote } from "@/lib/duo/jar";
import { show } from "@/lib/duo/overlay";
import { amount } from "@/lib/duo/rules";
import type { Duel, Goal, MealSlot, Reveal } from "@/lib/duo/types";
import { LOVE_JAR_STORAGE_KEY, worldSummary, type OurDateItem } from "@/lib/duo/worldSync";
import { toast } from "@/lib/toast";
import { Icon } from "../../Icon";
import { vibrate } from "../../ui";
import { AlbumTile } from "../Album";
import { CouchArt, DatesArt, JarArt, PulseArt, RoomArt, WheelArt } from "../art/StudioArt";
import { Both } from "../Both";
import { DuelCard } from "../DuelCard";
import { GameArt } from "../games/art";
import { GoalCard } from "../GoalCard";
import { HabitCall } from "../habits/Two";
import { NextJob } from "../Jobs";
import { myMoves, unread } from "../news";
import { GameTile, PlateLead, PlateTile, QuestionLead, QuestionTile, SleepLead } from "../Now";
import { NightLead, NightTile } from "../night/Card";
import { DayCard } from "../onward/DayCard";
import { MissionCard, Shelf, TripCard } from "../onward/HomeCards";
import { ThenCard } from "../onward/ThenCard";
import { Count } from "../parts";
import { StoryDoor } from "../story/Story";
import type { Us } from "../useUs";

/** Structured 2-part Couple Bento rendered cleanly inside the Together lens on Home. */
export function TogetherShowcase({
  us,
  lead,
  rest,
  night,
  q,
  ask,
  meal,
  plate,
  on,
  score,
  goals,
  fill,
  free,
  push,
}: {
  us: Us;
  lead: string;
  rest: readonly string[];
  night: Parameters<typeof NightLead>[0]["n"] | null;
  q: Parameters<typeof QuestionLead>[0]["q"] | null;
  ask: Reveal | undefined;
  meal: { day: string; slot: MealSlot };
  plate: Reveal | undefined;
  on: Duel | undefined;
  score: { mine: number; theirs: number; pull: number } | undefined;
  goals: Goal[];
  fill: (g: Goal) => number;
  free: boolean;
  push: { can: boolean; on: boolean; ask: () => Promise<string> };
}) {
  const { s, w, lang, today, wedding } = us;
  const ar = lang === "ar";
  const waitingCount = unread(us) + myMoves(us).length;
  const [localJar, setLocalJar] = useState<JarNote[]>([]);
  const [localDates, setLocalDates] = useState<OurDateItem[]>([]);

  useEffect(() => {
    try { setLocalJar(parseJarNotes(localStorage.getItem(LOVE_JAR_STORAGE_KEY))); } catch {}
    try {
      const parsed = JSON.parse(localStorage.getItem("life.our.dates") ?? "[]");
      if (Array.isArray(parsed)) setLocalDates(parsed);
    } catch {}
  }, [s.things.length]);

  const summary = worldSummary({
    things: s.things,
    paired: s.phase === "paired",
    localJar,
    localDates,
    roomStats: {
      games: s.games.filter((g) => g.over_at).length,
      posts: s.posts.length,
      goals: s.goals.filter((g) => g.done_at).length,
      days: wedding ? Math.max(0, Math.abs(daysBetween(today, wedding))) : 0,
    },
    today,
  });

  const leadCard: ReactNode =
    lead === "night" && night ? (
      <NightLead us={us} n={night} />
    ) : lead === "sleep" ? (
      <SleepLead us={us} />
    ) : lead === "question" && q ? (
      <QuestionLead us={us} q={q} r={ask} />
    ) : (
      <PlateLead us={us} day={meal.day} slot={meal.slot} r={plate} />
    );

  return (
    <section className="st-together st-together-lens" aria-label={ar ? "سوا والمرح" : "Together & Play"}>
      <div className="st-sec-head">
        <h2>{ar ? "لحظتنا الآن" : "Right now together"}</h2>
        {waitingCount > 0 && <span className="st-badge u-num">{waitingCount > 9 ? "9+" : waitingCount}</span>}
      </div>

      {/* Part 1: Full-width Featured Moment + Active Duel */}
      <div className="st-featured-stack">
        {leadCard}
        {on && score ? (
          <button type="button" className="u-tugrow st-paper" data-paper style={{ padding: "0.95rem 1rem", margin: 0, width: "100%" }} onClick={() => show({ k: "duel" })}>
            <Count className="u-big u-num" n={score.theirs} show={(n) => amount(on.metric, n)} />
            <span className="u-quiet" style={{ fontWeight: 700 }}>{w(`m.${on.metric}`)}</span>
            <Count className="u-big u-num" n={score.mine} show={(n) => amount(on.metric, n)} />
          </button>
        ) : (
          <DuelCard us={us} />
        )}
      </div>

      {/* Part 2: Balanced 2-Column Couple Rituals Grid */}
      <div className="st-couple-grid">
        <MissionCard us={us} />
        <HabitCall us={us} />
        <StoryDoor us={us} />
        <AlbumTile us={us} />
        {rest.map((c) =>
          c === "plate" ? (
            <PlateTile key={c} us={us} day={meal.day} slot={meal.slot} r={plate} />
          ) : c === "question" && q ? (
            <QuestionTile key={c} us={us} q={q} r={ask} />
          ) : c === "game" ? (
            <GameTile key={c} us={us} />
          ) : c === "night" && night ? (
            <NightTile key={c} us={us} n={night} />
          ) : null,
        )}
      </div>

      <div className="st-sec-head" style={{ marginTop: "0.35rem" }}>
        <h2>{ar ? "عالمنا" : "Our world"}</h2>
      </div>

      {/* Illustrated Our World Studio Grid */}
      <div className="st-world-grid" aria-label={ar ? "عالمنا" : "Our world"}>
        <button type="button" className="st-paper st-world-card" data-paper onClick={() => { vibrate("tap"); show({ k: "room" }); }}>
          <span className="st-world-pill u-num">{summary.roomUnlocked}/{summary.roomTotal}</span>
          <RoomArt size={42} />
          <div><b>{ar ? "بيتنا" : "Our Home"}</b><small>{ar ? "زيّنوا غرفتكم سوا" : "Decorate together"}</small></div>
        </button>
        <button type="button" className="st-paper st-world-card" data-paper onClick={() => { vibrate("tap"); show({ k: "jar" }); }}>
          {summary.jarCount > 0 && <span className="st-world-pill u-num">{summary.jarCount > 99 ? "99+" : summary.jarCount}</span>}
          <JarArt size={42} />
          <div>
            <b>{ar ? "جرة الحب" : "Love Jar"}</b>
            <small>{summary.jarCount > 0 ? (ar ? `${summary.jarCount} رسالة مخبّاة` : `${summary.jarCount} sweet notes`) : (ar ? "رسايل دافية مخبّاة" : "Hidden sweet notes")}</small>
          </div>
        </button>
        <button type="button" className="st-paper st-world-card" data-paper onClick={() => { vibrate("tap"); show({ k: "spinner" }); }}>
          <WheelArt size={42} />
          <div><b>{ar ? "العجلة" : "Spin for It"}</b><small>{ar ? "نحسمها بلفة" : "Pick together"}</small></div>
        </button>
        <button type="button" className="st-paper st-world-card" data-paper onClick={() => { vibrate("tap"); show({ k: "dates" }); }}>
          {summary.nextDate && (
            <span className="st-world-pill u-num">
              {summary.nextDate.daysLeft === 0 ? (ar ? "اليوم" : "Today") : `${summary.nextDate.daysLeft}d`}
            </span>
          )}
          <DatesArt size={42} />
          <div>
            <b>{ar ? "مناسباتنا" : "Our Dates"}</b>
            <small>{summary.nextDate ? `${summary.nextDate.icon} ${summary.nextDate.daysLeft === 0 ? (ar ? "اليوم!" : "Today!") : (ar ? `بعد ${summary.nextDate.daysLeft} يوم` : `In ${summary.nextDate.daysLeft}d`)}` : (ar ? "أيامنا الحلوة" : "Milestones & trips")}</small>
          </div>
        </button>
        <button type="button" className="st-paper st-world-card" data-paper onClick={() => { vibrate("tap"); show({ k: "couch" }); }}>
          <CouchArt size={40} />
          <div><b>{ar ? "سهرة فلم" : "Watch Together"}</b><small>{ar ? "مؤقت مشترك" : "Synced timer"}</small></div>
        </button>
        <Link href="/chat" className="st-paper st-world-card" data-paper onClick={() => vibrate("tap")}>
          <PulseArt size={40} />
          <div><b>{ar ? "نبض" : "Heartbeat"}</b><small>{s.here.on ? (ar ? "موجود الآن" : "Here now") : (ar ? "سوا دائماً" : "Always close")}</small></div>
        </Link>
      </div>

      <Shelf us={us} />

      {/* Lower-frequency couple extras folded cleanly */}
      <details className="st-more">
        <summary>
          <span>{ar ? "أهداف وتفاصيل أخرى" : "Goals & more together"}</span>
          <Icon name="down" className="size-4" />
        </summary>
        <div style={{ display: "grid", gap: "0.75rem", padding: "0 0.85rem 0.9rem" }}>
          <Both us={us} />
          <DayCard us={us} far />
          <NextJob us={us} />
          <TripCard us={us} />
          <ThenCard us={us} />
          {goals.length > 0 && (
            <div className="u-stack">
              <div style={{ display: "flex", alignItems: "center" }}>
                <h3 className="u-h2 u-grow">{w("goals")}</h3>
                <button type="button" className="u-btn u-btn-soft u-btn-sm" onClick={() => show({ k: "goal" })}>{w("goal.new")}</button>
              </div>
              {goals.map((g) => <GoalCard key={g.id} us={us} g={g} fill={fill(g)} />)}
            </div>
          )}
          {(goals.length === 0 || free) && (
            <div className="lk-starts">
              {goals.length === 0 && (
                <button type="button" className="u-tile u-blue" onClick={() => show({ k: "goal" })}>
                  <svg viewBox="0 0 72 48" aria-hidden><path d="M2 46Q34 10 70 46Z" fill="var(--u-grass)" /><path d="M38 28V5" stroke="var(--u-ink)" strokeWidth={3.5} strokeLinecap="round" /><path d="M38 5h21l-6 6 6 6H38Z" fill="#ff8a6b" /></svg>
                  <b>{w("goal.new")}</b>
                </button>
              )}
              {free && (
                <button type="button" className="u-tile u-sun" onClick={() => show({ k: "duel" })}>
                  <GameArt kind="tug" size={56} />
                  <b>{w("duel.new")}</b>
                </button>
              )}
            </div>
          )}
        </div>
      </details>

      {push.can && !push.on && (
        <button
          type="button"
          className="u-btn u-btn-soft"
          onClick={() => void push.ask().then((r) => r !== "settings" && toast("", w(r === "on" ? "me.pushOn" : "me.pushNo")))}
        >
          <Icon name="bell" className="size-6" />
          {w("me.push")}
        </button>
      )}
    </section>
  );
}
