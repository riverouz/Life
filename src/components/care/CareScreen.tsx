"use client";

import { SpeechCard } from "./Speech";
import { TipStrip } from "./Tip";
import { daysBetween } from "@/lib/dates";
import { useSettings, useToday } from "@/lib/hooks";
import { useI18n } from "@/lib/useI18n";
import { PageHeader, Skeleton } from "../ui";
import { Breathing } from "./Breathing";
import { DrinksCard, MindCard, StretchCard, SupplementShelf, WaterBottle, WindDownCard } from "./Cards";
import { Craving } from "./Craving";
import { JournalCard } from "./Journal";
import { WeeklyReport } from "./WeeklyReport";
import { FastingCard, IraqiDishes, PortionGuide } from "./Food";
import { GroomingCard, LetterCard, TimelineCard } from "./Wedding";
import { SoundsCard } from "./Sounds";
import { SleepChart } from "./SleepChart";
import { Segments, useSegment } from "../Segments";

const TABS = ["fuel", "mind", "sleep", "groom"] as const;

export function CareScreen() {
  const { t } = useI18n();
  const today = useToday();
  const settings = useSettings();
  const [tab, setTab] = useSegment("care", "fuel", TABS);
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
      <PageHeader title={t("care.title")} sub={t("care.sub")} />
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
      <div key={tab} className="stage space-y-4">
        <TipStrip tab={tab} today={today} />
        {tab === "fuel" && (
          <>
            <WaterBottle today={today} />
            <SupplementShelf today={today} />
            <DrinksCard today={today} />
            <FastingCard />
            <PortionGuide />
            <IraqiDishes />
          </>
        )}
        {tab === "mind" && (
          <>
            <MindCard today={today} />
            <JournalCard today={today} />
            <Breathing today={today} />
            <Craving today={today} />
            <WeeklyReport today={today} />
          </>
        )}
        {tab === "sleep" && (
          <>
            <WindDownCard today={today} left={left} />
            <SleepChart today={today} />
            <SoundsCard />
            <StretchCard today={today} />
          </>
        )}
        {tab === "groom" && (
          <>
            <GroomingCard today={today} left={left} />
            <TimelineCard left={left} />
            <SpeechCard today={today} />
            <LetterCard today={today} />
          </>
        )}
      </div>
    </div>
  );
}
