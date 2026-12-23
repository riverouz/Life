"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { markSeen } from "@/lib/entries";
import { weekday, type Day } from "@/lib/dates";
import { vibrate } from "@/lib/haptics";
import type { Key } from "@/lib/i18n";
import { storyWeekDay, weekStartOf } from "@/lib/insights";
import { usePrefs } from "@/lib/hooks";
import { useI18n } from "@/lib/useI18n";
import { Falcon, type FalconMood } from "../mascot/Falcon";
import { useDuo } from "@/lib/duo/useDuo";
import { useBackClose } from "../ui";
import { useWeek } from "./WeeklyReport";

/** How long each card stays before the next, unless you hold it. */
const CARD_MS = 6000;

export const storyId = (today: Day) => `story-${weekStartOf(today)}`;

/** Friday is the last day of the Saturday-to-Friday week: the story's day. */
export const storyDay = (today: Day) => weekday(today) === 5;


interface StoryCard {
  tone: "intro" | "move" | "rest" | "next";
  mood: FalconMood;
  kicker: string;
  big: string;
  unit?: string;
  lines: string[];
  say: string;
}

/** The week as four swipeable cards with Saqr: the numbers that matter, then one thing for next week. */
export function WeekStory({ open, onClose, today }: { open: boolean; onClose: () => void; today: Day }) {
  const { t, lang } = useI18n();
  const prefs = usePrefs();
  const week = useWeek(storyWeekDay(today), today);
  const [i, setI] = useState(0);
  const [held, setHeld] = useState(false);
  const [wasOpen, setWasOpen] = useState(open);
  const closeBtn = useRef<HTMLButtonElement>(null);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setI(0);
  }
  const close = () => {
    void markSeen(storyId(storyWeekDay(today)));
    onClose();
  };
  useBackClose(open, close);

  useEffect(() => {
    if (!open) return;
    closeBtn.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
      const fwd = lang === "ar" ? "ArrowLeft" : "ArrowRight";
      const back = lang === "ar" ? "ArrowRight" : "ArrowLeft";
      if (e.key === fwd) setI((n) => Math.min(n + 1, 3));
      if (e.key === back) setI((n) => Math.max(n - 1, 0));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // close only reads stable values; re-binding per render is not needed
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, lang]);

  if (!open || !week) return null;
  const { r, focus, span, left, name, share, workoutGoal } = week;
  const fmt = (n: number) => String(Math.round(n * 10) / 10);

  const cards: StoryCard[] = [
    {
      tone: "intro",
      mood: "proud",
      kicker: span,
      big: t("report.title"),
      lines: left > 0 ? [t("story.left", { n: left })] : [],
      say: t("story.hi", { name }),
    },
    {
      tone: "move",
      mood: r.workouts >= workoutGoal ? "cheer" : "focus",
      kicker: t("story.move"),
      big: fmt(r.workouts),
      unit: t("story.workouts", { g: workoutGoal }),
      lines: [
        r.weightDelta == null
          ? t("story.noWeigh")
          : r.weightDelta < 0
            ? t("story.down", { n: fmt(-r.weightDelta) })
            : r.weightDelta > 0
              ? t("story.up", { n: fmt(r.weightDelta) })
              : t("story.same"),
      ],
      say: t(r.workouts >= workoutGoal ? "story.moveGood" : "story.moveMore"),
    },
    {
      tone: "rest",
      mood: r.sleepAvg != null && r.sleepAvg >= 7 ? "happy" : "sleepy",
      kicker: t("story.rest"),
      big: r.sleepAvg != null ? fmt(r.sleepAvg) : "–",
      unit: t("story.sleepUnit"),
      lines: [t("story.water", { n: r.waterDays }), ...(r.moodAvg != null ? [t("story.mood", { n: fmt(r.moodAvg) })] : [])],
      say: t(r.sleepAvg != null && r.sleepAvg >= 7 ? "story.restGood" : "story.restMore"),
    },
    {
      tone: "next",
      mood: focus === "good" ? "cheer" : "focus",
      kicker: t("story.next"),
      big: t(focus ? (`report.next.${focus}` as Key) : "report.note"),
      lines: [],
      say: t("story.bye"),
    },
  ];
  const card = cards[i];
  const last = i === cards.length - 1;
  const go = (d: 1 | -1) => {
    vibrate("tick");
    if (d === 1 && last) return close();
    setI((n) => Math.min(Math.max(n + d, 0), cards.length - 1));
  };

  return createPortal(
    <div
      className="story"
      data-tone={card.tone}
      role="dialog"
      aria-modal="true"
      aria-roledescription={t("story.role")}
      aria-label={t("report.title")}
    >
      <div className="story-bars" aria-hidden>
        {cards.map((c, k) => (
          <span key={c.tone} className="story-bar">
            <i
              key={k === i ? `on-${i}` : `off-${k}`}
              data-state={k < i ? "done" : k === i ? "now" : "todo"}
              style={{ animationDuration: `${CARD_MS}ms`, animationPlayState: held ? "paused" : "running" }}
              onAnimationEnd={() => k === i && go(1)}
            />
          </span>
        ))}
      </div>
      <div className="story-top">
        <span className="text-[0.8125rem] font-bold opacity-80">{t("story.of", { i: i + 1, n: cards.length })}</span>
        <button ref={closeBtn} type="button" className="story-x press" aria-label={t("story.close")} onClick={close}>
          ✕
        </button>
      </div>
      <div
        className="story-stage"
        onPointerDown={() => setHeld(true)}
        onPointerUp={(e) => {
          setHeld(false);
          const box = e.currentTarget.getBoundingClientRect();
          const right = e.clientX - box.left > box.width / 2;
          go(right === (lang !== "ar") ? 1 : -1);
        }}
        onPointerLeave={() => setHeld(false)}
        onPointerCancel={() => setHeld(false)}
      >
        <div key={i} className="story-card" aria-live="polite">
          <p className="story-kicker">{card.kicker}</p>
          <Big text={card.big} unit={card.unit} long={card.tone === "next" || card.tone === "intro"} />
          {card.lines.map((l) => (
            <p key={l} className="story-line">
              {l}
            </p>
          ))}
          <div className="story-saqr">
            <Falcon mood={card.mood} size={112} hop={i + 1} hat={prefs.accessory} />
            <p className="story-say">{card.say}</p>
          </div>
        </div>
      </div>
      <div className="story-foot">
        <button type="button" className="story-btn press" onClick={() => go(-1)} disabled={i === 0} aria-label={t("story.prev")}>
          {lang === "ar" ? "→" : "←"}
        </button>
        {last ? (
          <>
            <button type="button" className="story-btn story-btn-wide press" onClick={() => void share()}>
              ↗ {t("share.btn")}
            </button>
            <button type="button" className="story-btn story-btn-main story-btn-wide press" onClick={close}>
              {t("story.done")}
            </button>
          </>
        ) : (
          <button type="button" className="story-btn story-btn-main story-btn-wide press" onClick={() => go(1)}>
            {t("story.nextCard")}
          </button>
        )}
      </div>
    </div>,
    document.body,
  );
}

function Big({ text, unit, long }: { text: string; unit?: string; long: boolean }): ReactNode {
  return (
    <h2 className={long ? "story-title" : "story-big figure"}>
      {text}
      {unit && <span className="story-unit"> {unit}</span>}
    </h2>
  );
}

/** Opens the story by itself once, on Friday, when nothing else is on screen. */
export function FridayStory({ today, ready }: { today: Day; ready: boolean }) {
  const prefs = usePrefs();
  // The two of them get the week together, on home. This one is still in Progress.
  const paired = useDuo().phase === "paired";
  const [open, setOpen] = useState(false);
  const due = ready && !paired && storyDay(today) && !prefs.seen.includes(storyId(today));
  useEffect(() => {
    if (!due) return;
    const id = window.setTimeout(() => {
      if (document.querySelector("dialog[open], .milestone, .story")) return;
      setOpen(true);
    }, 1800);
    return () => window.clearTimeout(id);
  }, [due]);
  if (!due && !open) return null;
  return <WeekStory open={open} onClose={() => setOpen(false)} today={today} />;
}
