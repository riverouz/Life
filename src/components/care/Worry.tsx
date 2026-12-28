"use client";

import { useRef, useState } from "react";
import { calmMinutes } from "@/lib/calm";
import { todayIn } from "@/lib/dates";
import { putEntry } from "@/lib/entries";
import { useToday } from "@/lib/hooks";
import { vibrate } from "@/lib/haptics";
import { falconReact } from "@/lib/mascot";
import { useI18n } from "@/lib/useI18n";
import { Button, Card, CardTitle } from "../ui";

const GROUND = [
  { n: 5, key: "ground.see", emoji: "👀" },
  { n: 4, key: "ground.touch", emoji: "✋" },
  { n: 3, key: "ground.hear", emoji: "👂" },
  { n: 2, key: "ground.smell", emoji: "👃" },
  { n: 1, key: "ground.taste", emoji: "👅" },
] as const;

/** 5-4-3-2-1: back into the room when the head runs ahead. One sense at a time, tap to move on. */
export function GroundingCard() {
  const { t, lang } = useI18n();
  const [step, setStep] = useState(-1), began = useRef(0), today = useToday() ?? todayIn();
  const done = step >= GROUND.length;
  const next = () => {
    vibrate(step + 1 >= GROUND.length ? "done" : "tick");
    if (step < 0) began.current = Date.now();
    if (step + 1 >= GROUND.length) { falconReact("breathe"); void putEntry({ kind: "calm", day: today, data: { what: "ground", minutes: Math.max(1, calmMinutes((Date.now() - began.current) / 1000)) } }); }
    setStep((s) => s + 1);
  };
  return (
    <Card className="ground-card st-paper" data-paper>
      <CardTitle icon="🌿" tone="mind">
        {t("ground.title")}
      </CardTitle>
      {step < 0 ? (
        <Button className="w-full" onClick={next}>
          {t("ground.start")}
        </Button>
      ) : done ? (
        <div className="animate-rise text-center">
          <p className="text-[1.0625rem] leading-snug font-bold">{t("ground.done")}</p>
          <button type="button" className="press mt-2 text-[0.8125rem] font-semibold text-ink-3" onClick={() => setStep(-1)}>
            {t("ground.again")}
          </button>
        </div>
      ) : (
        <>
          <button type="button" onClick={next} className="press w-full text-start" aria-live="polite">
            <span key={step} className="flex animate-rise items-center gap-3">
              <span className="ground-n figure tabular" aria-hidden>
                {GROUND[step].n}
              </span>
              <span className="min-w-0">
                <span className="block text-[1.0625rem] leading-snug font-bold">
                  {GROUND[step].emoji} {t(GROUND[step].key)}
                </span>
                <span className="mt-1 block text-[0.7812rem] font-semibold text-ink-3">{t("ground.tap")}</span>
              </span>
            </span>
            <span className="mt-3 flex gap-1" aria-hidden>
              {GROUND.map((g, i) => (
                <span key={g.key} className={`h-1.5 flex-1 rounded-full ${i <= step ? "bg-[var(--c-mind,var(--gold))]" : "bg-[var(--line)]"}`} />
              ))}
            </span>
          </button>
          {step > 0 && (
            <button
              type="button"
              className="st-chip-btn mt-3"
              data-paper
              onClick={() => { vibrate("tick"); setStep((s) => Math.max(0, s - 1)); }}
            >
              {lang === "ar" ? "← رجوع" : "← Back"}
            </button>
          )}
        </>
      )}
    </Card>
  );
}
