"use client";

import { useRef, useState } from "react";
import { calmMinutes } from "@/lib/calm";
import { todayIn } from "@/lib/dates";
import { putEntry } from "@/lib/entries";
import { useToday } from "@/lib/hooks";
import { vibrate } from "@/lib/haptics";
import type { Key } from "@/lib/i18n";
import { falconReact } from "@/lib/mascot";
import { useI18n } from "@/lib/useI18n";
import { Button, Card, CardTitle } from "../ui";

/** Feet to face: tense, then let go. Lit low, one part at a time, for nights the head won't switch off. */
export const SCAN = [
  { emoji: "🦶", key: "scan.feet" },
  { emoji: "🦵", key: "scan.legs" },
  { emoji: "🫁", key: "scan.belly" },
  { emoji: "✊", key: "scan.hands" },
  { emoji: "🤷", key: "scan.shoulders" },
  { emoji: "😌", key: "scan.face" },
] as const satisfies readonly { emoji: string; key: Key }[];

export function BodyScanCard() {
  const { t, lang } = useI18n();
  const [step, setStep] = useState(-1), began = useRef(0), today = useToday() ?? todayIn();
  const done = step >= SCAN.length;
  const next = () => {
    vibrate(step + 1 >= SCAN.length ? "done" : "tick");
    if (step < 0) began.current = Date.now();
    if (step + 1 >= SCAN.length) { falconReact("breathe"); void putEntry({ kind: "calm", day: today, data: { what: "scan", minutes: Math.max(1, calmMinutes((Date.now() - began.current) / 1000)) } }); }
    setStep((s) => s + 1);
  };
  return (
    <Card className="scan-card st-paper" data-paper>
      <CardTitle icon="🫧" tone="sleep">
        {t("scan.title")}
      </CardTitle>
      {step < 0 ? (
        <>
          <Button className="w-full" onClick={next}>
            {t("scan.start")}
          </Button>
        </>
      ) : done ? (
        <div className="animate-rise text-center">
          <p className="text-[1.0625rem] leading-snug font-bold">{t("scan.done")}</p>
          <button type="button" className="press mt-2 text-[0.8125rem] font-semibold text-ink-3" onClick={() => setStep(-1)}>
            {t("ground.again")}
          </button>
        </div>
      ) : (
        <>
          <button type="button" onClick={next} className="press w-full text-start" aria-live="polite">
            <span key={step} className="flex animate-rise items-center gap-3">
              <span className="ground-n scan-n" aria-hidden>
                {SCAN[step].emoji}
              </span>
              <span className="min-w-0">
                <span className="block text-[1.0312rem] leading-snug font-bold">{t(SCAN[step].key)}</span>
                <span className="mt-1 block text-[0.7812rem] font-semibold text-ink-3">{t("scan.tap")}</span>
              </span>
            </span>
            <span className="mt-3 flex gap-1" aria-hidden>
              {SCAN.map((g, i) => (
                <span key={g.key} className={`h-1.5 flex-1 rounded-full ${i <= step ? "bg-[var(--c-sleep,var(--gold))]" : "bg-[var(--line)]"}`} />
              ))}
            </span>
          </button>
          {step > 0 && (
            <button
              type="button"
              className="st-chip-btn mt-2.5"
              data-paper
              onClick={() => { vibrate("tick"); setStep((s) => Math.max(0, s - 1)); }}
            >
              {lang === "ar" ? "→ الخطوة السابقة" : "← Previous part"}
            </button>
          )}
        </>
      )}
    </Card>
  );
}
