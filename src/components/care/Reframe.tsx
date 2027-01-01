"use client";

import { useState } from "react";
import { vibrate } from "@/lib/haptics";
import { quote, type Key } from "@/lib/i18n";
import { toast } from "@/lib/toast";
import { useI18n } from "@/lib/useI18n";
import { Card, CardTitle } from "../ui";

/** Harsh thoughts that come up on a long road, each with a fairer one to say back. */
export const REFRAMES = [1, 2, 3, 4, 5, 6].map((n) => ({ q: `reframe.q${n}` as Key, a: `reframe.a${n}` as Key }));

export function ReframeCard() {
  const { t, lang } = useI18n();
  const [pick, setPick] = useState<number | null>(null);
  const copyAnswer = async () => {
    if (pick == null) return;
    try {
      await navigator.clipboard?.writeText(t(REFRAMES[pick].a));
      vibrate("done");
      toast("📋", lang === "ar" ? "تم النسخ" : "Copied");
    } catch {
      toast("", lang === "ar" ? "تعذر النسخ" : "Could not copy");
    }
  };
  return (
    <Card className="st-paper" data-paper>
      <CardTitle icon="🔁" tone="mind">
        {t("reframe.title")}
      </CardTitle>
      <div
        className="flex flex-wrap gap-1.5"
        onKeyDown={(e) => {
          if (e.key === "Escape" && pick != null) {
            e.preventDefault();
            setPick(null);
          }
        }}
      >
        {REFRAMES.map((r, i) => (
          <button
            key={r.q}
            type="button"
            data-paper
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
        <button
          type="button"
          data-paper
          aria-label={lang === "ar" ? "اختيار عشوائي" : "Shuffle thought"}
          onClick={() => {
            vibrate("tick");
            setPick((p) => ((p ?? -1) + 1 + Math.floor(Math.random() * (REFRAMES.length - 1))) % REFRAMES.length);
          }}
          className="press rounded-full bg-sunken px-3 py-2 text-[0.8438rem] font-semibold text-ink-2"
        >
          🎲
        </button>
      </div>
      {pick != null && (
        <div
          key={pick}
          className="animate-rise mt-3 rounded-2xl bg-mind-soft p-3"
          aria-live="polite"
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              e.preventDefault();
              setPick(null);
            }
          }}
        >
          <p className="text-[0.9688rem] leading-snug font-bold">{t(REFRAMES[pick].a)}</p>
          <div className="mt-2 flex justify-end">
            <button type="button" className="st-chip-btn" data-paper onClick={() => void copyAnswer()}>
              {lang === "ar" ? "📋 نسخ" : "📋 Copy"}
            </button>
          </div>
        </div>
      )}
    </Card>
  );
}
