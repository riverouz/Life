"use client";

import { setMeal } from "@/lib/actions";
import { MEAL_SLOTS, type MealQuality, type MealSlot } from "@/lib/db";
import type { Day } from "@/lib/dates";
import { offerUndo } from "@/lib/undo";
import { Card, CardTitle, vibrate } from "../ui";

const OPTIONS: { q: MealQuality; emoji: string; label: string; on: string }[] = [
  { q: "healthy", emoji: "🥗", label: "Healthy", on: "bg-accent-soft ring-2 ring-accent" },
  { q: "ok", emoji: "🙂", label: "OK", on: "bg-card ring-2 ring-ink-3" },
  { q: "bad", emoji: "🍔", label: "Not great", on: "bg-warm-soft ring-2 ring-warm" },
];

const SLOT_LABEL: Record<MealSlot, string> = { breakfast: "Breakfast", lunch: "Lunch", dinner: "Dinner" };

export function MealsCard({ today, meals }: { today: Day; meals: Partial<Record<MealSlot, MealQuality | null>> }) {
  const logged = MEAL_SLOTS.filter((s) => meals[s]);
  const healthy = logged.filter((s) => meals[s] === "healthy").length;

  return (
    <Card>
      <CardTitle
        right={
          logged.length > 0 && (
            <span className="tabular text-sm font-semibold text-ink-2">
              {healthy}/{logged.length} healthy
            </span>
          )
        }
      >
        Meals
      </CardTitle>
      <ul className="space-y-2">
        {MEAL_SLOTS.map((slot) => (
          <li key={slot} className="flex items-center gap-2">
            <span className="w-20 shrink-0 font-medium">{SLOT_LABEL[slot]}</span>
            <div className="grid flex-1 grid-cols-3 gap-1.5" role="group" aria-label={SLOT_LABEL[slot]}>
              {OPTIONS.map((o) => {
                const on = meals[slot] === o.q;
                return (
                  <button
                    key={o.q}
                    aria-pressed={on}
                    aria-label={`${SLOT_LABEL[slot]}: ${o.label}`}
                    onClick={() => {
                      vibrate();
                      const next = on ? null : o.q;
                      void setMeal(today, slot, next);
                      offerUndo(next == null ? "Cleared meal" : "Saved meal", async () => {
                        await setMeal(today, slot, meals[slot] ?? null);
                      });
                    }}
                    className={`flex min-h-12 flex-col items-center justify-center rounded-xl press ${on ? o.on : "bg-sunken"}`}
                  >
                    <span className={`text-xl leading-none ${on ? "animate-pop" : ""}`} aria-hidden>
                      {o.emoji}
                    </span>
                    <span className="mt-0.5 text-[11px] font-medium text-ink-2">{o.label}</span>
                  </button>
                );
              })}
            </div>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-sm text-ink-3">
        {healthy >= 2 ? "Two good meals is a great day. 💪" : "No calories, no weighing. Just an honest gut check."}
      </p>
    </Card>
  );
}
