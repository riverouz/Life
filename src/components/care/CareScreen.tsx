"use client";

import { Safe } from "@/components/Safe";
import { BodyScanCard } from "./BodyScan";
import { ReframeCard } from "./Reframe";
import { PostureCard } from "./Posture";
import { SpeechCard } from "./Speech";
import { GroundingCard, WorryBox } from "./Worry";
import { ToolList } from "../ToolList";
import type { Key } from "@/lib/i18n";
import { daysBetween, type Day } from "@/lib/dates";
import type { ReactNode } from "react";
import { useSettings, useToday } from "@/lib/hooks";
import { useI18n } from "@/lib/useI18n";
import { PageHeader, Skeleton } from "../ui";
import { usePrefs } from "@/lib/hooks";
import { ShareCountdownCard } from "./ShareCountdown";
import { ChecklistCard } from "./Checklist";
import { Breathing } from "./Breathing";
import { StretchCard, SupplementShelf, WindDownCard } from "./Cards";
import { Craving } from "./Craving";
import { FastingCard, FeastCard, MealsPerDayCard, IraqiDishes, PortionGuide } from "./Food";
import { GroomingCard, DanceCard, LetterCard, NervesCard, TimelineCard } from "./Wedding";
import { SoundsCard } from "./Sounds";
import { SuitCard } from "../weight/Suit";
import { BodyClockCard } from "./BodyClock";
import { CalmCheckCard } from "./CalmCheck";
import { JourneyStoryCard } from "./JourneyStory";
import { WorkoutScreen } from "../workout/WorkoutScreen";
import { DaySetup } from "../settings/SettingsScreen";
import { Segments, useSegDir, useSegment } from "../Segments";
import { PlanSummary } from "./PlanSummary";

export const PLAN_TABS = ["habits", "gym", "food", "calm", "wedding"] as const;
type Tab = (typeof PLAN_TABS)[number];
type Ctx = { today: Day; left: number; wedding: Day };
type PlanCard = { id: string; render: (c: Ctx) => ReactNode; emoji?: string; title?: Key; bride?: { emoji: string; title: Key } };

/** Tabs whose cards fold into one quiet list, each opening on tap. Habits and Gym show their setup as is. */
const FOLDED: ReadonlySet<Tab> = new Set(["food", "calm", "wedding"]);

/** One colour per area, used on every screen: food green, calm pink, wedding gold. */
export const AREA_HUE: Record<Tab, string> = {
  habits: "var(--accent)",
  gym: "var(--c-move)",
  food: "var(--c-food)",
  calm: "var(--c-mind)",
  wedding: "var(--c-wedding)",
};

/** Every card on each Plan tab, in order. Plan is where things get set up and practised, never logged twice. */
export const CARDS: Record<Tab, PlanCard[]> = {
  habits: [
    { id: "setup", render: () => <DaySetup /> },
    { id: "shelf", render: ({ today }) => <SupplementShelf today={today} /> },
  ],
  gym: [{ id: "gym", render: () => <WorkoutScreen embedded /> }],
  food: [
    { id: "mealsPerDay", emoji: "🍽️", title: "mpd.title", render: () => <MealsPerDayCard /> },
    { id: "fasting", emoji: "⏳", title: "fast.title", render: () => <FastingCard /> },
    { id: "portion", emoji: "🖐️", title: "portion.title", render: () => <PortionGuide /> },
    { id: "dishes", emoji: "📓", title: "dish.title", render: () => <IraqiDishes /> },
    { id: "feast", emoji: "✨", title: "feast.title", render: ({ today }) => <FeastCard today={today} /> },
    { id: "craving", emoji: "🍫", title: "crave.title", render: ({ today }) => <Craving today={today} /> },
  ],
  calm: [
    { id: "breathe", emoji: "🫧", title: "breathe.title", render: ({ today }) => <Breathing today={today} /> },
    { id: "winddown", emoji: "🌙", title: "wind.title", render: ({ today, left }) => <WindDownCard today={today} left={left} /> },
    { id: "worry", emoji: "📦", title: "worry.title", render: ({ today }) => <WorryBox today={today} /> },
    { id: "ground", emoji: "🌿", title: "ground.title", render: () => <GroundingCard /> },
    { id: "reframe", emoji: "🔁", title: "reframe.title", render: () => <ReframeCard /> },
    { id: "scan", emoji: "⭐", title: "scan.title", render: () => <BodyScanCard /> },
    { id: "sounds", emoji: "🎧", title: "snd.title", render: () => <SoundsCard /> },
    { id: "stretch", emoji: "🧍", title: "stretch.title", render: ({ today }) => <StretchCard today={today} /> },
  ],
  wedding: [
    { id: "checklist", emoji: "📋", title: "ck.title", render: ({ today, wedding }) => <ChecklistCard today={today} wedding={wedding} /> },
    { id: "timeline", emoji: "🕰️", title: "tl.title", render: ({ left }) => <TimelineCard left={left} /> },
    { id: "sharecount", emoji: "🔗", title: "shw.title", render: ({ wedding }) => <ShareCountdownCard wedding={wedding} /> },
    { id: "clock", emoji: "⏰", title: "clock.title", render: ({ today, wedding }) => <BodyClockCard today={today} wedding={wedding} /> },
    { id: "letter", emoji: "💌", title: "letter.title", bride: { emoji: "💌", title: "letter.titleBride" }, render: ({ today }) => <LetterCard today={today} /> },
    { id: "grooming", emoji: "✨", title: "groom.title", bride: { emoji: "✨", title: "bride.title" }, render: ({ today, left }) => <GroomingCard today={today} left={left} /> },
    { id: "suit", emoji: "🤵", title: "suit.title", bride: { emoji: "👗", title: "dress.title" }, render: ({ today, wedding }) => <SuitCard today={today} wedding={wedding} /> },
    { id: "speech", emoji: "🎤", title: "sp.title", render: ({ today }) => <SpeechCard today={today} /> },
    { id: "calmcheck", emoji: "🧘", title: "calm.title", render: ({ today }) => <CalmCheckCard today={today} /> },
    { id: "story", emoji: "🎞️", title: "js.title", render: ({ today, wedding }) => <JourneyStoryCard today={today} wedding={wedding} /> },
    { id: "nerves", emoji: "🫶", title: "nerves.title", render: ({ left }) => <NervesCard left={left} /> },
    { id: "posture", emoji: "📷", title: "posture.title", render: ({ today }) => <PostureCard today={today} /> },
    { id: "dance", emoji: "💃", title: "dance.title", render: ({ today }) => <DanceCard today={today} /> },
  ],
};

export function PlanScreen() {
  const { t } = useI18n();
  const role = usePrefs().role;
  const today = useToday();
  const settings = useSettings();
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
  const ctx = { today, left, wedding: settings.weddingDate };
  return (
    <div className="stage space-y-4">
      <PageHeader title={t("nav.plan")} />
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
      <div key={tab} className="stage seg-panel space-y-4" data-dir={segDir} style={{ "--area": AREA_HUE[tab] } as React.CSSProperties}>
        <Safe name="PlanSummary"><PlanSummary tab={tab} today={today} /></Safe>
        {FOLDED.has(tab) ? (
          <ToolList
            tools={CARDS[tab].map((c) => {
              const b = role === "bride" ? c.bride : undefined;
              return { id: c.id, emoji: b?.emoji ?? c.emoji ?? "•", title: b ? t(b.title) : c.title ? t(c.title) : c.id, hue: AREA_HUE[tab], render: () => c.render(ctx) };
            })}
          />
        ) : (
          CARDS[tab].map((c) => (
            <Safe key={c.id} name={c.id}>{c.render(ctx)}</Safe>
          ))
        )}
      </div>
    </div>
  );
}
