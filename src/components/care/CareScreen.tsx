"use client";

import { daysBetween } from "@/lib/dates";
import { useSettings, useToday } from "@/lib/hooks";
import { useI18n } from "@/lib/useI18n";
import { PageHeader, Skeleton } from "../ui";
import { Breathing } from "./Breathing";
import { DrinksCard, MindCard, StretchCard, SupplementShelf, WaterBottle, WindDownCard } from "./Cards";
import { Craving } from "./Craving";
import { JournalCard } from "./Journal";
import { RemindersCard } from "./RemindersCard";
import { WeeklyReport } from "./WeeklyReport";

export function CareScreen() {
  const { t } = useI18n();
  const today = useToday();
  const settings = useSettings();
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
      <WaterBottle today={today} />
      <WeeklyReport today={today} />
      <MindCard today={today} />
      <JournalCard today={today} />
      <Breathing today={today} />
      <WindDownCard today={today} left={left} />
      <SupplementShelf today={today} />
      <DrinksCard today={today} />
      <StretchCard today={today} />
      <Craving today={today} />
      <RemindersCard />
    </div>
  );
}
