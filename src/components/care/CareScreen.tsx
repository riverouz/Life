"use client";

import { Safe } from "@/components/Safe";
import { BodyScanCard } from "./BodyScan";
import { ReframeCard } from "./Reframe";
import { PostureCard } from "./Posture";
import { SpeechCard } from "./Speech";
import { GroundingCard, WorryBox } from "./Worry";
import { TipStrip } from "./Tip";
import { daysBetween, type Day } from "@/lib/dates";
import type { ReactNode } from "react";
import { useHabits, useSettings, useToday } from "@/lib/hooks";
import { useI18n } from "@/lib/useI18n";
import { PageHeader, Skeleton } from "../ui";
import { Breathing } from "./Breathing";
import { StretchCard, SupplementShelf, WindDownCard } from "./Cards";
import { Craving } from "./Craving";
import { FastingCard, FeastCard, MealsPerDayCard, IraqiDishes, PortionGuide } from "./Food";
import { GroomingCard, DanceCard, LetterCard, NervesCard, TimelineCard } from "./Wedding";
import { SoundsCard } from "./Sounds";
import { SuitCard } from "../weight/Suit";
import { WorkoutScreen } from "../workout/WorkoutScreen";
import { DaySetup } from "../settings/SettingsScreen";
import { Segments, useSegDir, useSegment } from "../Segments";

export const PLAN_TABS = ["habits", "gym", "food", "calm", "wedding"] as const;
type Tab = (typeof PLAN_TABS)[number];
type Ctx = { today: Day; left: number; wedding: Day };

/** Every card on each Plan tab, in order. Plan is where things get set up and practised, never logged twice. */
export const CARDS: Record<Tab, { id: string; render: (c: Ctx) => ReactNode }[]> = {
  habits: [
    { id: "setup", render: () => <DaySetup /> },
    { id: "shelf", render: ({ today }) => <SupplementShelf today={today} /> },
  ],
  gym: [{ id: "gym", render: () => <WorkoutScreen embedded /> }],
  food: [
    { id: "tip-fuel", render: ({ today }) => <TipStrip tab="fuel" today={today} /> },
    { id: "mealsPerDay", render: () => <MealsPerDayCard /> },
    { id: "fasting", render: () => <FastingCard /> },
    { id: "portion", render: () => <PortionGuide /> },
    { id: "dishes", render: () => <IraqiDishes /> },
    { id: "feast", render: ({ today }) => <FeastCard today={today} /> },
    { id: "craving", render: ({ today }) => <Craving today={today} /> },
  ],
  calm: [
    { id: "tip-mind", render: ({ today }) => <TipStrip tab="mind" today={today} /> },
    { id: "breathe", render: ({ today }) => <Breathing today={today} /> },
    { id: "winddown", render: ({ today, left }) => <WindDownCard today={today} left={left} /> },
    { id: "worry", render: ({ today }) => <WorryBox today={today} /> },
    { id: "ground", render: () => <GroundingCard /> },
    { id: "reframe", render: () => <ReframeCard /> },
    { id: "scan", render: () => <BodyScanCard /> },
    { id: "sounds", render: () => <SoundsCard /> },
    { id: "stretch", render: ({ today }) => <StretchCard today={today} /> },
  ],
  wedding: [
    { id: "tip-groom", render: ({ today }) => <TipStrip tab="groom" today={today} /> },
    { id: "timeline", render: ({ left }) => <TimelineCard left={left} /> },
    { id: "letter", render: ({ today }) => <LetterCard today={today} /> },
    { id: "grooming", render: ({ today, left }) => <GroomingCard today={today} left={left} /> },
    { id: "suit", render: ({ today, wedding }) => <SuitCard today={today} wedding={wedding} /> },
    { id: "speech", render: ({ today }) => <SpeechCard today={today} /> },
    { id: "nerves", render: ({ left }) => <NervesCard left={left} /> },
    { id: "posture", render: ({ today }) => <PostureCard today={today} /> },
    { id: "dance", render: ({ today }) => <DanceCard today={today} /> },
  ],
};

export function PlanScreen() {
  const { t } = useI18n();
  const today = useToday();
  const settings = useSettings();
  const lists = useHabits();
  const [tab, setTab] = useSegment("plan", "habits", PLAN_TABS);
  const segDir = useSegDir(tab, PLAN_TABS);
  if (!today || !settings) {
    return (
      <div className="space-y-4 pt-6" aria-busy>
        <Skeleton className="h-12 w-1/2" />
        <Skeleton className="h-64" />
      </div>
    );
  }
  const left = daysBetween(today, settings.weddingDate);
  return (
    <div className="stage space-y-4">
      <PageHeader
        title={t("nav.plan")}
        sub={t("plan.sub")}
        scene="care"
        mood="focus"
        figure={lists ? lists.habits.length + (settings.supplementsEnabled ? lists.supplements.length : 0) : null}
        unit={t("plan.daily")}
      />
      <Segments
        value={tab}
        onChange={setTab}
        items={[
          { id: "habits", emoji: "📋", label: t("pTab.habits") },
          { id: "gym", emoji: "🏋️", label: t("pTab.gym") },
          { id: "food", emoji: "🍽️", label: t("pTab.food") },
          { id: "calm", emoji: "🌿", label: t("pTab.calm") },
          { id: "wedding", emoji: "💍", label: t("pTab.wedding") },
        ]}
      />
      <div key={tab} className="stage seg-panel space-y-4" data-dir={segDir}>
        {CARDS[tab].map((c) => (
          <Safe key={c.id} name={c.id}>{c.render({ today, left, wedding: settings.weddingDate })}</Safe>
        ))}
      </div>
    </div>
  );
}
