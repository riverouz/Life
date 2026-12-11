"use client";

import { useToday } from "@/lib/hooks";
import { useI18n } from "@/lib/useI18n";
import { PageHeader, Skeleton } from "../ui";
import { Breathing } from "./Breathing";
import { Craving } from "./Craving";

export function CareScreen() {
  const { t } = useI18n();
  const today = useToday();
  if (!today) {
    return (
      <div className="space-y-4 pt-6" aria-busy>
        <Skeleton className="h-12 w-1/2" />
        <Skeleton className="h-64" />
      </div>
    );
  }
  return (
    <div className="stage space-y-4">
      <PageHeader title={t("care.title")} sub={t("care.sub")} />
      <Breathing today={today} />
      <Craving today={today} />
    </div>
  );
}
