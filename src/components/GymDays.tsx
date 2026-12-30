"use client";

import { useState } from "react";
import { vibrate } from "@/lib/haptics";
import { DAY_KEYS } from "@/lib/i18n";
import { cleanGymDays } from "@/lib/workouts";
import { useI18n } from "@/lib/useI18n";

const ORDER = [6, 0, 1, 2, 3, 4, 5]; // Saturday first, like the calendar.

/** Tap the days you actually train. */
export function GymDays({ value, onChange }: { value: string; onChange: (days: string) => void }) {
  const { t } = useI18n();
  const [local, setLocal] = useState(value);
  // Follow a change from outside (sync, another screen) without an effect.
  const [seen, setSeen] = useState(value);
  if (value !== seen) {
    setSeen(value);
    setLocal(value);
  }
  const picked = new Set(cleanGymDays(local).split("").filter(Boolean));
  const toggle = (digit: number) => {
    setLocal((current) => {
      const next = new Set(cleanGymDays(current).split("").filter(Boolean));
      const key = String(digit);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      const days = [...next].sort().join("");
      onChange(days);
      return days;
    });
  };
  return (
    <div className="i-days" role="group" aria-label={t("gym.pick")}>
      {ORDER.map((digit) => {
        const on = picked.has(String(digit));
        return (
          <button
            key={digit}
            type="button"
            data-paper
            aria-pressed={on}
            onClick={() => { vibrate(on ? "off" : "on"); toggle(digit); }}
            className={`press grid h-11 flex-1 place-items-center rounded-xl text-xs font-semibold ${on ? "bg-accent text-accent-ink" : "bg-sunken text-ink-2"}`}
          >
            {t(DAY_KEYS[digit])}
          </button>
        );
      })}
    </div>
  );
}
