"use client";

import type { Day } from "@/lib/dates";
import { putEntry, removeEntry } from "@/lib/entries";
import { vibrate } from "@/lib/haptics";
import { useEntries } from "@/lib/hooks";
import { quote } from "@/lib/i18n";
import { offerUndo } from "@/lib/undo";
import { useI18n } from "@/lib/useI18n";
import { Card, CardTitle } from "../ui";

// --- Invited to a feast ------------------------------------------------------------

const FEAST_STEPS = [
  { emoji: "🥚", key: "feast.before" },
  { emoji: "🥗", key: "feast.plate" },
  { emoji: "🪑", key: "feast.seat" },
  { emoji: "🚶", key: "feast.after" },
  { emoji: "🌅", key: "feast.tomorrow" },
] as const;

/** An عزيمة plan: enjoy the night without undoing the week. Marking it explains tomorrow's scale. */
export function FeastCard({ today }: { today: Day }) {
  const { t, lang } = useI18n();
  const feasts = useEntries("feast");
  const mine = feasts?.find((e) => e.day === today);
  const toggle = () => {
    if (mine) {
      vibrate("off");
      void removeEntry(mine.id);
      offerUndo(t("feast.title"), async () => {
        await putEntry({ id: `feast-${today}`, kind: "feast", day: today, data: {} });
      });
    } else {
      vibrate("confirm");
      void putEntry({ id: `feast-${today}`, kind: "feast", day: today, data: {} });
    }
  };
  return (
    <Card className="feast-card st-paper" data-paper>
      <CardTitle icon="🍖" tone="food">
        {t("feast.title")}
      </CardTitle>
      <ol className="grid gap-2">
        {FEAST_STEPS.map((s) => (
          <li key={s.key} className="feast-step">
            <span className="text-xl" aria-hidden>{s.emoji}</span>
            <span>{t(s.key)}</span>
          </li>
        ))}
      </ol>
      <p className="feast-say mt-3">
        <span className="block text-[0.75rem] font-semibold text-ink-3">{t("feast.sayLabel")}</span>
        <span className="block text-[0.9375rem] font-bold">{quote(t("feast.say"), lang)}</span>
      </p>
      <button
        type="button"
        data-paper
        onClick={toggle}
        aria-pressed={!!mine}
        className={`press mt-3 min-h-12 w-full rounded-2xl px-4 font-semibold ${mine ? "bg-food text-white" : "bg-sunken"}`}
      >
        {mine ? t("feast.marked") : t("feast.mark")}
      </button>
    </Card>
  );
}
