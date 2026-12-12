"use client";

import { useState } from "react";
import { vibrate } from "@/lib/haptics";
import { quote, type Key } from "@/lib/i18n";
import { useI18n } from "@/lib/useI18n";
import { Card, CardTitle } from "../ui";

/** Harsh thoughts that come up on a long road, each with a fairer one to say back. */
export const REFRAMES = [1, 2, 3, 4, 5, 6].map((n) => ({ q: `reframe.q${n}` as Key, a: `reframe.a${n}` as Key }));

export function ReframeCard() {
  const { t, lang } = useI18n();
  const [pick, setPick] = useState<number | null>(null);
  return (
    <Card>
      <CardTitle icon="🔁" tone="mind">
        {t("reframe.title")}
      </CardTitle>
      <div className="flex flex-wrap gap-1.5">
        {REFRAMES.map((r, i) => (
          <button
            key={r.q}
            type="button"
            aria-pressed={pick === i}
            onClick={() => {
              vibrate("tick");
              setPick(pick === i ? null : i);
            }}
            className={`press rounded-full px-3 py-2 text-start text-[0.8438rem] leading-snug font-semibold ${pick === i ? "bg-mind on-fill" : "bg-sunken text-ink-2"}`}
          >
            {quote(t(r.q), lang)}
          </button>
        ))}
      </div>
      {pick != null && (
        <p key={pick} className="animate-rise mt-3 rounded-2xl bg-mind-soft p-3 text-[0.9688rem] leading-snug font-bold" aria-live="polite">
          {t(REFRAMES[pick].a)}
        </p>
      )}
    </Card>
  );
}
