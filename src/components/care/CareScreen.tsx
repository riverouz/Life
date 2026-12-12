"use client";

import { Safe } from "@/components/Safe";
import { BodyScanCard } from "./BodyScan";
import { ReframeCard } from "./Reframe";
import { PostureCard } from "./Posture";
import { SpeechCard } from "./Speech";
import { GroundingCard, WorryBox } from "./Worry";
import { TipStrip } from "./Tip";
import { daysBetween, type Day } from "@/lib/dates";
import { useState, type ReactNode } from "react";
import { useDayCheckin, usePrefs, useSettings, useToday, useWater } from "@/lib/hooks";
import { updatePrefs } from "@/lib/entries";
import { countWords, type Key } from "@/lib/i18n";
import { MOODS } from "@/lib/insights";
import { useI18n } from "@/lib/useI18n";
import { PageHeader, Sheet, Skeleton } from "../ui";
import { Breathing } from "./Breathing";
import { DrinksCard, MindCard, StretchCard, SupplementShelf, WaterBottle, WindDownCard } from "./Cards";
import { Craving } from "./Craving";
import { JournalCard } from "./Journal";
import { WeeklyReport } from "./WeeklyReport";
import { FastingCard, FeastCard, IraqiDishes, PortionGuide } from "./Food";
import { GroomingCard, LetterCard, DanceCard, NervesCard, TimelineCard } from "./Wedding";
import { SoundsCard } from "./Sounds";
import { SleepChart } from "./SleepChart";
import { Segments, useSegDir, useSegment } from "../Segments";

const TABS = ["fuel", "mind", "sleep", "groom"] as const;
type Tab = (typeof TABS)[number];
type Ctx = { today: Day; left: number };

/** Every card on each Care tab, in order. Any of them can be hidden from the page. */
export const CARDS: Record<Tab, { id: string; emoji: string; render: (c: Ctx) => ReactNode }[]> = {
  fuel: [
    { id: "tip-fuel", emoji: "🦅", render: ({ today }) => <TipStrip tab="fuel" today={today} /> },
    { id: "water", emoji: "💧", render: ({ today }) => <WaterBottle today={today} /> },
    { id: "shelf", emoji: "💊", render: ({ today }) => <SupplementShelf today={today} /> },
    { id: "drinks", emoji: "☕", render: ({ today }) => <DrinksCard today={today} /> },
    { id: "fasting", emoji: "⏳", render: () => <FastingCard /> },
    { id: "portion", emoji: "🍽️", render: () => <PortionGuide /> },
    { id: "dishes", emoji: "🥘", render: () => <IraqiDishes /> },
    { id: "feast", emoji: "🍖", render: ({ today }) => <FeastCard today={today} /> },
  ],
  mind: [
    { id: "tip-mind", emoji: "🦅", render: ({ today }) => <TipStrip tab="mind" today={today} /> },
    { id: "mind", emoji: "🧠", render: ({ today }) => <MindCard today={today} /> },
    { id: "journal", emoji: "📓", render: ({ today }) => <JournalCard today={today} /> },
    { id: "breathe", emoji: "🌬️", render: ({ today }) => <Breathing today={today} /> },
    { id: "worry", emoji: "📦", render: ({ today }) => <WorryBox today={today} /> },
    { id: "ground", emoji: "🌿", render: () => <GroundingCard /> },
    { id: "reframe", emoji: "🔁", render: () => <ReframeCard /> },
    { id: "craving", emoji: "🍫", render: ({ today }) => <Craving today={today} /> },
    { id: "report", emoji: "📊", render: ({ today }) => <WeeklyReport today={today} /> },
  ],
  sleep: [
    { id: "tip-sleep", emoji: "🦅", render: ({ today }) => <TipStrip tab="sleep" today={today} /> },
    { id: "winddown", emoji: "🌙", render: ({ today, left }) => <WindDownCard today={today} left={left} /> },
    { id: "scan", emoji: "🫧", render: () => <BodyScanCard /> },
    { id: "sleepchart", emoji: "📈", render: ({ today }) => <SleepChart today={today} /> },
    { id: "sounds", emoji: "🎧", render: () => <SoundsCard /> },
    { id: "stretch", emoji: "🧘", render: ({ today }) => <StretchCard today={today} /> },
  ],
  groom: [
    { id: "tip-groom", emoji: "🦅", render: ({ today }) => <TipStrip tab="groom" today={today} /> },
    { id: "grooming", emoji: "💈", render: ({ today, left }) => <GroomingCard today={today} left={left} /> },
    { id: "timeline", emoji: "🗓️", render: ({ left }) => <TimelineCard left={left} /> },
    { id: "speech", emoji: "🎤", render: ({ today }) => <SpeechCard today={today} /> },
    { id: "nerves", emoji: "🫶", render: ({ left }) => <NervesCard left={left} /> },
    { id: "posture", emoji: "📷", render: ({ today }) => <PostureCard today={today} /> },
    { id: "dance", emoji: "💃", render: ({ today }) => <DanceCard today={today} /> },
    { id: "letter", emoji: "💌", render: ({ today }) => <LetterCard today={today} /> },
  ],
};

export function CareScreen() {
  const { t, lang } = useI18n();
  const today = useToday();
  const settings = useSettings();
  const water = useWater(today);
  const checkin = useDayCheckin(today);
  const [tab, setTab] = useSegment("care", "fuel", TABS);
  const segDir = useSegDir(tab, TABS);
  const prefs = usePrefs();
  const [editing, setEditing] = useState(false);
  if (!today || !settings) {
    return (
      <div className="space-y-4 pt-6" aria-busy>
        <Skeleton className="h-12 w-1/2" />
        <Skeleton className="h-64" />
      </div>
    );
  }
  const left = daysBetween(today, settings.weddingDate);
  // The scene's number follows the tab you're on: water, last night's sleep, today's mood, the days left.
  const careFigure = () => {
    if (tab === "fuel") return { figure: water?.count ?? 0, figureTail: `/${water?.goal ?? settings.waterGoal}`, unit: t("scene.water"), mood: "happy" as const, progress: (water?.count ?? 0) / Math.max(1, water?.goal ?? settings.waterGoal) };
    if (tab === "sleep") {
      const h = checkin?.sleep;
      return h != null ? { figure: h, decimals: Number.isInteger(h) ? 0 : 1, unit: t("scene.sleep"), mood: "sleepy" as const, progress: h / 8 } : { figure: "—", unit: t("scene.sleep"), mood: "sleepy" as const };
    }
    if (tab === "mind") {
      const m = checkin?.mood;
      return { figure: m != null ? MOODS[Math.min(4, Math.max(0, Math.round(m) - 1))].emoji : "—", unit: t("scene.mood"), mood: "idle" as const };
    }
    return {
      figure: Math.max(0, left),
      unit: countWords(`${Math.max(0, left)} ${t("hero.daysTo")}`, lang).replace(/^\S+\s/, ""),
      mood: "proud" as const,
    };
  };
  return (
    <div className="stage space-y-4">
      <PageHeader title={t("care.title")} scene="care" chapterNo={5} {...careFigure()} />
      <Segments
        value={tab}
        onChange={setTab}
        items={[
          { id: "fuel", emoji: "💧", label: t("seg.fuel") },
          { id: "mind", emoji: "🧠", label: t("seg.mind") },
          { id: "sleep", emoji: "🌙", label: t("seg.sleep") },
          { id: "groom", emoji: "🤵", label: t("seg.groom") },
        ]}
      />
      <div key={tab} className="stage seg-panel space-y-4" data-dir={segDir}>
        {CARDS[tab]
          .filter((c) => !prefs.careHidden.includes(c.id))
          .map((c) => (
            <Safe key={c.id} name={c.id}>{c.render({ today, left })}</Safe>
          ))}
        <button className="care-edit press mx-auto flex items-center gap-2 rounded-full px-4 py-2 text-[13px] font-semibold text-ink-3" onClick={() => setEditing(true)}>
          <span aria-hidden>⚙️</span> {t("careEdit.open")}
        </button>
      </div>
      <Sheet open={editing} onClose={() => setEditing(false)} title={t("careEdit.title")}>
        <ul className="space-y-1.5">
          {CARDS[tab].map((c) => {
            const on = !prefs.careHidden.includes(c.id);
            return (
              <li key={c.id}>
                <button
                  role="switch"
                  aria-checked={on}
                  onClick={() =>
                    void updatePrefs((p) => ({
                      careHidden: on ? [...new Set([...p.careHidden, c.id])] : p.careHidden.filter((x) => x !== c.id),
                    }))
                  }
                  className="press flex min-h-13 w-full items-center gap-3 rounded-2xl bg-sunken px-3 py-2.5 text-start"
                >
                  <span className="text-xl" aria-hidden>{c.emoji}</span>
                  <span className={`min-w-0 flex-1 font-semibold ${on ? "" : "text-ink-3 line-through"}`}>{t(`careCard.${c.id}` as Key)}</span>
                  <span className={`care-switch ${on ? "on" : ""}`} aria-hidden />
                </button>
              </li>
            );
          })}
        </ul>
      </Sheet>
    </div>
  );
}
