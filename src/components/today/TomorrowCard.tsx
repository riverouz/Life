"use client";

import { addDays, weekday, type Day } from "@/lib/dates";
import { useEntries, usePrefs } from "@/lib/hooks";
import type { Key } from "@/lib/i18n";
import { tomorrowItems, type TomorrowItem } from "@/lib/tomorrow";
import { useI18n } from "@/lib/useI18n";
import { Card, CardTitle } from "../ui";

/** In the evening: what tomorrow holds, so it can be planned before bed rather than discovered at 7 AM. */
export function TomorrowCard({ today, left, gymDay, count }: { today: Day; left: number; gymDay: boolean | null; count: number }) {
  const { t } = useI18n();
  const prefs = usePrefs();
  const suit = useEntries("suit");
  const bride = prefs.role === "bride";
  const tomorrow = addDays(today, 1);
  const items = tomorrowItems({
    left: left - 1,
    gymDay,
    count,
    weekday: weekday(tomorrow),
    groomOff: prefs.groomOff,
    role: prefs.role,
    suitTomorrow: (suit ?? []).some((e) => e.day === tomorrow),
  });
  if (!items.length) return null;
  return (
    <Card className="tomorrow-card">
      <CardTitle icon="🌅" tone="sleep">
        {t("tmr.title")}
      </CardTitle>
      <ul className="flex flex-wrap gap-2">
        {items.map((it, i) => (
          <li key={i} className={`tomorrow-chip${i === 0 && it.kind !== "list" ? " lead" : ""}`}>
            <span aria-hidden>{emojiOf(it, bride)}</span> {labelOf(it, t, bride)}
          </li>
        ))}
      </ul>
    </Card>
  );
}

function emojiOf(it: TomorrowItem, bride: boolean): string {
  switch (it.kind) {
    case "wedding":
      return "💍";
    case "milestone":
      return "⭐";
    case "groom":
      return it.emoji;
    case "suit":
      return bride ? "👗" : "🤵";
    case "gym":
      return "🏋️";
    case "rest":
      return "🛋️";
    case "report":
      return "📊";
    case "list":
      return "📋";
  }
}

function labelOf(it: TomorrowItem, t: (k: Key, v?: Record<string, string | number>) => string, bride: boolean): string {
  switch (it.kind) {
    case "wedding":
      return t("tmr.wedding");
    case "milestone":
      return t("tmr.milestone", { n: it.n });
    case "groom":
      return t(`groom.s.${it.id}` as Key);
    case "suit":
      return t(bride ? "ck.l.dress" : "tmr.suit");
    case "gym":
      return t("tmr.gym");
    case "rest":
      return t("tmr.rest");
    case "report":
      return t("tmr.report");
    case "list":
      return t("tmr.list", { n: it.n });
  }
}
