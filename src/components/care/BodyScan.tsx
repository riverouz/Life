"use client";

import { useState } from "react";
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
  const { t } = useI18n();
  const [step, setStep] = useState(-1);
  const done = step >= SCAN.length;
  const next = () => {
    vibrate(step + 1 >= SCAN.length ? "done" : "tick");
    if (step + 1 >= SCAN.length) falconReact("breathe");
    setStep((s) => s + 1);
  };
  return (
    <Card className="scan-card">
      <CardTitle icon="🫧" tone="sleep" sub={t("scan.sub")}>
        {t("scan.title")}
      </CardTitle>
      {step < 0 ? (
        <>
          <Button className="w-full" onClick={next}>
            {t("scan.start")}
          </Button>
          <p className="mt-2 text-[12.5px] leading-snug text-ink-3">{t("scan.rule")}</p>
        </>
      ) : done ? (
        <div className="animate-rise text-center">
          <p className="text-[17px] leading-snug font-bold">{t("scan.done")}</p>
          <button type="button" className="press mt-2 text-[13px] font-semibold text-ink-3" onClick={() => setStep(-1)}>
            {t("ground.again")}
          </button>
        </div>
      ) : (
        <button type="button" onClick={next} className="press w-full text-start" aria-live="polite">
          <span key={step} className="flex animate-rise items-center gap-3">
            <span className="ground-n scan-n" aria-hidden>
              {SCAN[step].emoji}
            </span>
            <span className="min-w-0">
              <span className="block text-[16.5px] leading-snug font-bold">{t(SCAN[step].key)}</span>
              <span className="mt-1 block text-[12.5px] font-semibold text-ink-3">{t("scan.tap")}</span>
            </span>
          </span>
          <span className="mt-3 flex gap-1" aria-hidden>
            {SCAN.map((g, i) => (
              <span key={g.key} className={`h-1.5 flex-1 rounded-full ${i <= step ? "bg-[var(--c-sleep,var(--gold))]" : "bg-[var(--line)]"}`} />
            ))}
          </span>
        </button>
      )}
    </Card>
  );
}
