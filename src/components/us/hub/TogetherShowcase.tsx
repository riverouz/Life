"use client";
import type { ReactNode } from "react";
import { show } from "@/lib/duo/overlay";
import { amount } from "@/lib/duo/rules";
import type { Duel, Goal, MealSlot, Reveal } from "@/lib/duo/types";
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

/** Curated secondary showcase keeping partner moments & entertainment crisp and inviting below the Input Hub. */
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
  const { s, w, lang } = us;
  const ar = lang === "ar";
  const waitingCount = unread(us) + myMoves(us).length;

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
    <section className="st-together" aria-label={ar ? "سوا والمرح" : "Together & Play"}>
      <div className="st-sec-head">
        <h2>{ar ? "سوا والمرح" : "Together & Play"}</h2>
        {waitingCount > 0 && <span className="st-badge u-num">{waitingCount > 9 ? "9+" : waitingCount}</span>}
      </div>

      {/* Horizontal snapping Partner Action Rail */}
      <div className="st-rail no-scrollbar">
        <div>{leadCard}</div>
        <div>
          {on && score ? (
            <button type="button" className="u-tugrow st-paper" style={{ padding: "1rem", margin: 0, height: "100%" }} onClick={() => show({ k: "duel" })}>
              <Count className="u-big u-num" n={score.theirs} show={(n) => amount(on.metric, n)} />
              <span className="u-quiet" style={{ fontWeight: 700 }}>{w(`m.${on.metric}`)}</span>
              <Count className="u-big u-num" n={score.mine} show={(n) => amount(on.metric, n)} />
            </button>
          ) : (
            <DuelCard us={us} />
          )}
        </div>
        <StoryDoor us={us} />
        <HabitCall us={us} />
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
        <MissionCard us={us} />
        <AlbumTile us={us} />
      </div>

      {/* Illustrated Our World Studio Grid */}
      <div className="st-world-grid" aria-label={ar ? "عالمنا" : "Our world"}>
        <button type="button" className="st-paper st-world-card" data-paper onClick={() => { vibrate("tap"); show({ k: "room" }); }}>
          <RoomArt size={42} />
          <div><b>{ar ? "بيتنا" : "Our Home"}</b><small>{ar ? "زيّنوا غرفتكم سوا" : "Decorate together"}</small></div>
        </button>
        <button type="button" className="st-paper st-world-card" data-paper onClick={() => { vibrate("tap"); show({ k: "jar" }); }}>
          <JarArt size={42} />
          <div><b>{ar ? "جرة الحب" : "Love Jar"}</b><small>{ar ? "رسايل دافية مخبّاة" : "Hidden sweet notes"}</small></div>
        </button>
        <button type="button" className="st-paper st-world-card" data-paper onClick={() => { vibrate("tap"); show({ k: "spinner" }); }}>
          <WheelArt size={42} />
          <div><b>{ar ? "العجلة" : "Spin for It"}</b><small>{ar ? "نحسمها بلفة" : "Pick together"}</small></div>
        </button>
        <button type="button" className="st-paper st-world-card" data-paper onClick={() => { vibrate("tap"); show({ k: "dates" }); }}>
          <DatesArt size={42} />
          <div><b>{ar ? "مناسباتنا" : "Our Dates"}</b><small>{ar ? "أيامنا الحلوة" : "Milestones & trips"}</small></div>
        </button>
        <button type="button" className="st-paper st-world-card" data-paper onClick={() => { vibrate("tap"); show({ k: "couch" }); }}>
          <CouchArt size={40} />
          <div><b>{ar ? "سهرة فلم" : "Watch Together"}</b><small>{ar ? "مؤقت مشترك" : "Synced timer"}</small></div>
        </button>
        <button type="button" className="st-paper st-world-card" data-paper onClick={() => { vibrate("tap"); show({ k: "room" }); }}>
          <PulseArt size={40} />
          <div><b>{ar ? "نبض" : "Heartbeat"}</b><small>{s.here.on ? (ar ? "موجود الآن" : "Here now") : (ar ? "سوا دائماً" : "Always close")}</small></div>
        </button>
      </div>

      <Shelf us={us} />

      {/* Lower-frequency couple extras folded cleanly so / stays fast & focused */}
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
