"use client";

import { useEffect, useRef, useState } from "react";
import { breathAt, PATTERNS } from "@/lib/breathe";
import { CALM_SECS, calmId, TENSE } from "@/lib/bigDay";
import type { Day } from "@/lib/dates";
import { putEntry } from "@/lib/entries";
import { vibrate } from "@/lib/haptics";
import { useEntries } from "@/lib/hooks";
import { falconReact } from "@/lib/mascot";
import { useI18n } from "@/lib/useI18n";
import { Button, Card, CardTitle, Sheet } from "../ui";

type Step = "before" | "breathe" | "after" | "done";

export interface CalmResult {
  before: number;
  after: number;
}

/** The day's saved calm check, if you did one. */
export function useCalm(day: Day | null): CalmResult | null | undefined {
  const rows = useEntries("calm");
  if (!rows || !day) return rows === undefined ? undefined : null;
  const row = rows.find((e) => e.id === calmId(day));
  const before = Number(row?.data.before);
  const after = Number(row?.data.after);
  return row && before && after ? { before, after } : null;
}

function Scale({ value, onPick }: { value: number | null; onPick: (n: number) => void }) {
  const { t } = useI18n();
  return (
    <>
      <div className="grid grid-cols-5 gap-2">
        {TENSE.map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => onPick(n)}
            aria-pressed={value === n}
            className={`press figure min-h-14 rounded-2xl text-xl font-extrabold tabular ${value === n ? "bg-mind on-fill" : "bg-sunken text-ink-2"}`}
          >
            {n}
          </button>
        ))}
      </div>
      <div className="mt-1.5 flex justify-between text-[0.75rem] font-semibold text-ink-3">
        <span>{t("calm.low")}</span>
        <span>{t("calm.high")}</span>
      </div>
    </>
  );
}

/** Thirty seconds, start to finish: how tense, breathe with the circle, how tense now. */
export function CalmSheet({ open, onClose, day }: { open: boolean; onClose: () => void; day: Day }) {
  const { t } = useI18n();
  const [step, setStep] = useState<Step>("before");
  const [before, setBefore] = useState<number | null>(null);
  const [after, setAfter] = useState<number | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [wasOpen, setWasOpen] = useState(open);
  const startedAt = useRef(0);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setStep("before");
      setBefore(null);
      setAfter(null);
      setElapsed(0);
    }
  }

  useEffect(() => {
    if (step !== "breathe") return;
    startedAt.current = performance.now();
    const id = window.setInterval(() => {
      const e = (performance.now() - startedAt.current) / 1000;
      if (e < CALM_SECS) return setElapsed(e);
      window.clearInterval(id);
      setElapsed(CALM_SECS);
      vibrate("done");
      setStep("after");
    }, 100);
    return () => window.clearInterval(id);
  }, [step]);

  const pickBefore = (n: number) => {
    vibrate("tap");
    setBefore(n);
    setStep("breathe");
  };
  const pickAfter = (n: number) => {
    vibrate("confirm");
    setAfter(n);
    setStep("done");
    falconReact("breathe");
    void putEntry({ id: calmId(day), kind: "calm", day, data: { before: before ?? n, after: n } });
    void putEntry({ kind: "breathe", day, data: { pattern: "calm", minutes: CALM_SECS / 60 } });
  };

  const state = step === "breathe" ? breathAt(PATTERNS.calm, elapsed) : null;
  const phaseKind = state?.kind ?? null;
  const lastKindRef = useRef<string | null>(null);
  useEffect(() => {
    if (step !== "breathe" || !phaseKind) {
      lastKindRef.current = null;
      return;
    }
    if (lastKindRef.current !== phaseKind) {
      lastKindRef.current = phaseKind;
      vibrate(phaseKind === "in" ? "on" : phaseKind === "hold" ? "tick" : "off");
    }
  }, [step, phaseKind]);
  const left = Math.max(0, Math.ceil(CALM_SECS - elapsed));

  return (
    <Sheet open={open} onClose={onClose} title={t("calm.title")}>
      {step === "before" && (
        <>
          <p className="mb-3 text-[1.0625rem] font-bold">{t("calm.how")}</p>
          <Scale value={before} onPick={pickBefore} />
        </>
      )}
      {step === "breathe" && (
        <>
          <p className="mb-1 text-[1.0625rem] font-bold">{t("calm.breathe")}</p>
          <div className="breath-stage" aria-live="polite">
            <div className="breath-orb" style={{ transform: `scale(${state?.scale ?? 0.7})`, transition: "transform 120ms linear" }} />
            <div className="breath-label">
              {state && (
                <>
                  <span className="text-xl font-extrabold">{t(state.kind === "in" ? "breathe.in" : state.kind === "out" ? "breathe.out" : "breathe.hold")}</span>
                  <span className="figure text-3xl font-extrabold tabular">{left}</span>
                </>
              )}
            </div>
          </div>
          <progress className="st-work-prog mt-3 w-full" value={Math.min(CALM_SECS, elapsed)} max={CALM_SECS} />
          <button type="button" className="press mt-2 w-full py-2 text-[0.8125rem] font-semibold text-ink-3" onClick={() => setStep("after")}>
            {t("calm.skip")}
          </button>
        </>
      )}
      {step === "after" && (
        <>
          <p className="mb-3 text-[1.0625rem] font-bold">{t("calm.howNow")}</p>
          <Scale value={after} onPick={pickAfter} />
        </>
      )}
      {step === "done" && before != null && after != null && (
        <>
          <p className="text-[1.0625rem] leading-snug font-bold">
            {after < before ? t("calm.better", { a: before, b: after }) : t("calm.same", { b: after })}
          </p>
          <Button className="mt-4 w-full" onClick={onClose}>
            {t("story.done")}
          </Button>
        </>
      )}
    </Sheet>
  );
}

/** In Plan > Wedding: the calm check whenever you want it, with the last result. */
export function CalmCheckCard({ today }: { today: Day }) {
  const { t } = useI18n();
  const rows = useEntries("calm");
  const [open, setOpen] = useState(false);
  const last = [...(rows ?? [])].filter((r) => r.day).sort((a, b) => (a.day! < b.day! ? 1 : -1))[0];
  return (
    <Card className="st-paper" data-paper>
      <CardTitle icon="🫶" tone="move" sub={t("calm.sub")}>
        {t("calm.title")}
      </CardTitle>
      {last && (
        <p className="mb-3 text-[0.875rem] font-semibold text-ink-2 tabular">{t("calm.last", { a: Number(last.data.before), b: Number(last.data.after) })}</p>
      )}
      <Button className="w-full" onClick={() => setOpen(true)}>
        {last ? t("calm.again") : t("calm.start")}
      </Button>
      <CalmSheet open={open} onClose={() => setOpen(false)} day={today} />
    </Card>
  );
}
