"use client";

import type { Day } from "@/lib/dates";
import { useHealth } from "@/lib/healthBridge";
import { useImported } from "@/lib/hooks";
import { useI18n } from "@/lib/useI18n";
import { Card, CardTitle } from "../ui";

/** Today's steps and resting heart rate from the watch. Android app only, once connected. */
export function WatchCard({ today }: { today: Day }) {
  const { t } = useI18n();
  const h = useHealth();
  const day = useImported(h.native && h.connected ? today : null);
  if (!h.native || !h.connected || !day || (day.steps == null && day.resting == null)) return null;

  return (
    <Card>
      <CardTitle>⌚ {t("watch.today")}</CardTitle>
      <div className="tabular flex flex-wrap items-baseline gap-x-5 gap-y-1">
        {day.steps != null && <p className="text-2xl font-bold">👣 {t("watch.steps", { n: day.steps.toLocaleString("en") })}</p>}
        {day.resting != null && <p className="text-lg font-semibold text-ink-2">❤️ {t("watch.resting", { n: day.resting })}</p>}
      </div>
    </Card>
  );
}
