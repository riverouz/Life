"use client";

import { setMeal } from "@/lib/actions";
import { MEAL_SLOTS, type MealQuality, type MealSlot } from "@/lib/db";
import type { Day } from "@/lib/dates";
import type { Key } from "@/lib/i18n";
import { offerUndo } from "@/lib/undo";
import { useI18n } from "@/lib/useI18n";
import { Card, CardTitle, vibrate } from "../ui";

const OPTIONS: { q: MealQuality; emoji: string; label: Key; on: string }[] = [
  { q: "healthy", emoji: "🥗", label: "meals.healthy", on: "bg-accent-soft ring-2 ring-accent" },
  { q: "ok", emoji: "🙂", label: "meals.ok", on: "bg-card ring-2 ring-ink-3" },
  { q: "bad", emoji: "🍔", label: "meals.bad", on: "bg-warm-soft ring-2 ring-warm" },
];

const SLOT_KEY: Record<MealSlot, Key> = { breakfast: "meals.breakfast", lunch: "meals.lunch", dinner: "meals.dinner" };

export function MealsCard({ today, meals }: { today: Day; meals: Partial<Record<MealSlot, MealQuality | null>> }) {
  const { t } = useI18n();
  const logged = MEAL_SLOTS.filter((s) => meals[s]);
  const healthy = logged.filter((s) => meals[s] === "healthy").length;

  return (
    <Card>
      <CardTitle
        right={
          logged.length > 0 && (
            <span className="tabular text-sm font-semibold text-ink-2">
              {t("meals.healthyCount", { n: healthy, t: logged.length })}
            </span>
          )
        }
      >
        {t("meals.title")}
      </CardTitle>
      <ul className="space-y-2">
        {MEAL_SLOTS.map((slot) => (
          <li key={slot} className="flex items-center gap-2">
            <span className="w-16 shrink-0 font-medium">{t(SLOT_KEY[slot])}</span>
            <div className="grid flex-1 grid-cols-3 gap-1.5" role="group" aria-label={t(SLOT_KEY[slot])}>
              {OPTIONS.map((o) => {
                const on = meals[slot] === o.q;
                return (
                  <button
                    key={o.q}
                    aria-pressed={on}
                    aria-label={`${t(SLOT_KEY[slot])}: ${t(o.label)}`}
                    onClick={() => {
                      vibrate();
                      const next = on ? null : o.q;
                      void setMeal(today, slot, next);
                      offerUndo(next == null ? t("undo.mealClear") : t("undo.meal"), async () => {
                        await setMeal(today, slot, meals[slot] ?? null);
                      });
                    }}
                    className={`flex min-h-12 flex-col items-center justify-center rounded-xl press ${on ? o.on : "bg-sunken"}`}
                  >
                    <span className={`text-xl leading-none ${on ? "animate-pop" : ""}`} aria-hidden>
                      {o.emoji}
                    </span>
                    <span className="mt-0.5 text-[11px] font-medium text-ink-2">{t(o.label)}</span>
                  </button>
                );
              })}
            </div>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-sm text-ink-3">
        {healthy >= 2 ? t("meals.goodDay") : t("meals.hint")}
      </p>
    </Card>
  );
}
