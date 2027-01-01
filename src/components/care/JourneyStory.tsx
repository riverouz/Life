"use client";
/* eslint-disable @next/next/no-img-element -- photos are local blob URLs */

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { bigCount } from "@/lib/i18n";
import { journeyFacts, journeyStoryId } from "@/lib/bigDay";
import { formatDay, type Day } from "@/lib/dates";
import { markSeen } from "@/lib/entries";
import { vibrate } from "@/lib/haptics";
import { useDoneDays, useEntries, usePrefs, useSets, useSettings, useWeights } from "@/lib/hooks";
import { beforeAfter } from "@/lib/photoSize";
import { useBlobUrl, usePhotos } from "@/lib/photos";
import { useI18n } from "@/lib/useI18n";
import { workoutDays } from "@/lib/workouts";
import type { Photo } from "@/lib/db";
import { Falcon, type FalconMood } from "../mascot/Falcon";
import { Button, Card, CardTitle, useBackClose } from "../ui";

const CARD_MS = 6500;
const POSES = ["front", "side", "back"] as const;

interface Slide {
  id: string;
  tone: "intro" | "move" | "rest" | "next";
  mood: FalconMood;
  kicker: string;
  big?: string;
  unit?: string;
  title?: string;
  lines: string[];
  say: string;
  photos?: { before: Photo; after: Photo };
}

function PhotoPair({ before, after }: { before: Photo; after: Photo }) {
  const a = useBlobUrl(before.blob);
  const b = useBlobUrl(after.blob);
  return (
    <div className="mt-3 grid grid-cols-2 gap-2">
      {[
        { url: a, day: before.day },
        { url: b, day: after.day },
      ].map((p) => (
        <figure key={p.day} className="relative aspect-[3/4] overflow-hidden rounded-2xl bg-sunken">
          {p.url && <img src={p.url} alt="" className="size-full object-cover" />}
          <figcaption className="glass-chip absolute bottom-1.5 start-1.5 rounded-full px-2 py-0.5 text-[0.75rem] font-bold tabular">
            {formatDay(p.day, { day: "numeric", month: "short" })}
          </figcaption>
        </figure>
      ))}
    </div>
  );
}

/** The whole journey in a few swipeable cards, made for the wedding morning. */
export function JourneyStory({ open, onClose, today }: { open: boolean; onClose: () => void; today: Day }) {
  const { t, lang } = useI18n();
  const prefs = usePrefs();
  const settings = useSettings();
  const weights = useWeights();
  const doneDays = useDoneDays();
  const sets = useSets();
  const letters = useEntries("letter");
  const photos = usePhotos("progress");
  const [i, setI] = useState(0);
  const [held, setHeld] = useState(false);
  const [wasOpen, setWasOpen] = useState(open);
  const closeBtn = useRef<HTMLButtonElement>(null);
  const keyActRef = useRef<(e: KeyboardEvent) => void>(() => {});
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setI(0);
  }
  useBackClose(open, onClose);
  useEffect(() => {
    if (open) closeBtn.current?.focus();
  }, [open]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => keyActRef.current(e);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  if (!open || !settings || !weights || !doneDays || !sets) return null;
  const f = journeyFacts({
    start: settings.journeyStart || today,
    wedding: settings.weddingDate,
    startKg: settings.startWeightKg,
    weights,
    active: [...doneDays.values()].flatMap((d) => [...d]),
    workouts: workoutDays(sets).size,
  });
  const pair = POSES.map((p) => beforeAfter(photos ?? [], p)).find(Boolean) ?? null;
  const hasLetters = !!letters?.length && today >= settings.weddingDate;
  const kg = (n: number) => (Math.round(n * 10) / 10).toFixed(1);

  const slides: Slide[] = [
    {
      id: "intro",
      tone: "intro",
      mood: "proud",
      kicker: t("js.kicker"),
      ...bigCount(f.days, t("js.days"), lang),
      lines: [t("js.from", { date: formatDay(settings.journeyStart || today, { day: "numeric", month: "long" }) })],
      say: t("js.sayStart"),
    },
  ];
  if (pair) slides.push({ id: "photos", tone: "rest", mood: "happy", kicker: t("js.photos"), lines: [], say: t("js.sayPhotos"), photos: pair });
  if (f.changeKg != null && f.startKg != null && f.nowKg != null && f.changeKg !== 0) {
    slides.push({
      id: "weight",
      tone: "move",
      mood: "cheer",
      kicker: t("js.weight"),
      big: `${f.changeKg > 0 ? "+" : "−"}${kg(Math.abs(f.changeKg))}`,
      unit: t("unit.kg"),
      lines: [t("js.kgLine", { a: kg(f.startKg), b: kg(f.nowKg) })],
      say: t("js.sayWeight"),
    });
  }
  if (f.bestRun > 1 || f.workouts > 0) {
    slides.push({
      id: "effort",
      tone: "move",
      mood: "focus",
      kicker: t("js.effort"),
      ...bigCount(f.bestRun, t("js.run"), lang),
      lines: [t("js.workouts", { n: f.workouts }), t("js.active", { n: f.activeDays })],
      say: t("js.sayEffort"),
    });
  }
  slides.push({ id: "day", tone: "next", mood: "cheer", kicker: t("js.kicker"), title: t("js.day"), lines: [], say: t(hasLetters ? "js.sayLetters" : "js.sayEnjoy") });

  const s = slides[Math.min(i, slides.length - 1)];
  const last = i >= slides.length - 1;
  const go = (d: 1 | -1) => {
    vibrate("tick");
    if (d === 1 && last) return onClose();
    setI((n) => Math.min(Math.max(n + d, 0), slides.length - 1));
  };
  keyActRef.current = (e: KeyboardEvent) => {
    if (e.key === "Escape") { e.preventDefault(); onClose(); }
    else if (e.key === " " && !last) { e.preventDefault(); vibrate("tick"); setHeld((h) => !h); }
    else if (e.key === "ArrowRight") { e.preventDefault(); go(lang === "ar" ? -1 : 1); }
    else if (e.key === "ArrowLeft") { e.preventDefault(); go(lang === "ar" ? 1 : -1); }
  };

  return createPortal(
    <div className="story" data-tone={s.tone} role="dialog" aria-modal="true" aria-roledescription={t("story.role")} aria-label={t("js.title")}>
      <div className="story-bars" aria-hidden>
        {slides.map((c, k) => (
          <span key={c.id} className="story-bar">
            <i
              key={k === i ? `on-${i}` : `off-${k}`}
              data-state={k < i ? "done" : k === i ? "now" : "todo"}
              style={{ animationDuration: `${CARD_MS}ms`, animationPlayState: held || last ? "paused" : "running" }}
              onAnimationEnd={() => k === i && !last && go(1)}
            />
          </span>
        ))}
      </div>
      <div className="story-top">
        <span className="text-[0.8125rem] font-bold opacity-80">{t("story.of", { i: i + 1, n: slides.length })}</span>
        <div className="flex items-center gap-2">
          {!last && (
            <button
              type="button"
              className="story-x press"
              aria-pressed={held}
              aria-label={held ? (lang === "ar" ? "متابعة" : "Resume") : (lang === "ar" ? "إيقاف مؤقت" : "Pause")}
              onClick={() => { vibrate("tick"); setHeld((h) => !h); }}
            >
              {held ? "▶" : "⏸"}
            </button>
          )}
          <button ref={closeBtn} type="button" className="story-x press" aria-label={t("story.close")} onClick={onClose}>
            ✕
          </button>
        </div>
      </div>
      <div
        className="story-stage"
        onPointerDown={() => setHeld(true)}
        onPointerUp={(e) => {
          setHeld(false);
          const box = e.currentTarget.getBoundingClientRect();
          if (box.width <= 0) return;
          const right = e.clientX - box.left > box.width / 2;
          go(right === (lang !== "ar") ? 1 : -1);
        }}
        onPointerLeave={() => setHeld(false)}
        onPointerCancel={() => setHeld(false)}
      >
        <div key={s.id} className="story-card" aria-live="polite">
          <p className="story-kicker">{s.kicker}</p>
          {s.big != null && (
            <h2 className="story-big figure" dir="ltr">
              {s.big}
              {s.unit && <span className="story-unit"> {s.unit}</span>}
            </h2>
          )}
          {s.title && <h2 className="story-title">{s.title}</h2>}
          {s.photos && <PhotoPair before={s.photos.before} after={s.photos.after} />}
          {s.lines.map((l) => (
            <p key={l} className="story-line">
              {l}
            </p>
          ))}
          <div className="story-saqr">
            <Falcon mood={s.mood} size={s.photos ? 80 : 112} hop={i + 1} hat={prefs.accessory} />
            <p className="story-say">{s.say}</p>
          </div>
        </div>
      </div>
      <div className="story-foot">
        <button type="button" className="story-btn press" onClick={() => go(-1)} disabled={i === 0} aria-label={t("story.prev")}>
          {lang === "ar" ? "→" : "←"}
        </button>
        <button type="button" className="story-btn story-btn-main story-btn-wide press" onClick={() => go(1)}>
          {last ? (hasLetters ? `💌 ${t("js.letters")}` : t("story.done")) : t("story.nextCard")}
        </button>
      </div>
    </div>,
    document.body,
  );
}

/** Opens by itself once on the wedding morning, after the wedding-day cheer and before the letters. */
export function WeddingMorningStory({ today, wedding, ready }: { today: Day; wedding: Day; ready: boolean }) {
  const prefs = usePrefs();
  const id = journeyStoryId(wedding);
  const due = ready && today === wedding && !prefs.seen.includes(id);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!due) return;
    const tm = window.setTimeout(() => setOpen(true), 900);
    return () => window.clearTimeout(tm);
  }, [due]);
  if (!due && !open) return null;
  return (
    <JourneyStory
      open={open}
      today={today}
      onClose={() => {
        setOpen(false);
        void markSeen(id);
      }}
    />
  );
}

/** In Plan > Wedding: what the story will hold, and a replay once the day has come. */
export function JourneyStoryCard({ today, wedding }: { today: Day; wedding: Day }) {
  const { t, lang } = useI18n();
  const [open, setOpen] = useState(false);
  const unlocked = today >= wedding;
  return (
    <Card className="st-paper" data-paper>
      <CardTitle icon="🎞️" tone="gold">
        {t("js.title")}
      </CardTitle>
      {unlocked ? (
        <Button className="w-full" onClick={() => setOpen(true)}>
          {t("js.replay")}
        </Button>
      ) : (
        <>
          <p className="text-[0.875rem] leading-snug text-ink-2">{t("js.locked")}</p>
          <Button variant="soft" className="mt-3 w-full" onClick={() => setOpen(true)}>
            {lang === "ar" ? "🎞️ معاينة رحلتي للآن" : "🎞️ Preview story so far"}
          </Button>
        </>
      )}
      <JourneyStory open={open} onClose={() => setOpen(false)} today={today} />
    </Card>
  );
}
