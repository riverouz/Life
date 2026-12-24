"use client";

import { useEffect, useRef, useState } from "react";
import { breathAt, PATTERNS, type BreathPatternId } from "@/lib/breathe";
import { putEntry } from "@/lib/entries";
import { falconReact } from "@/lib/mascot";
import { vibrate } from "@/lib/haptics";
import type { Day } from "@/lib/dates";
import type { Key } from "@/lib/i18n";
import { useI18n } from "@/lib/useI18n";
import { Bean, type Face } from "../us/Bean";
import { useUs } from "../us/useUs";
import { Button, Card, CardTitle } from "../ui";

const IDS: BreathPatternId[] = ["calm", "box", "sleep"];
const MINUTES = [1, 3, 5];

/** One of the two breathes with you. Logs the session when it finishes. */
export function Breathing({ today }: { today: Day }) {
  const { t } = useI18n();
  const [pattern, setPattern] = useState<BreathPatternId>("calm");
  const [minutes, setMinutes] = useState(3);
  const [running, setRunning] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [finished, setFinished] = useState(false);
  const lastKind = useRef<string>("");
  const startedAt = useRef(0);

  const total = minutes * 60;
  useEffect(() => {
    if (!running) return;
    startedAt.current = performance.now();
    const id = window.setInterval(() => {
      const e = (performance.now() - startedAt.current) / 1000;
      if (e < total) {
        setElapsed(e);
        return;
      }
      // Done: stop the clock and keep the session, once.
      window.clearInterval(id);
      setElapsed(total);
      setRunning(false);
      setFinished(true);
      vibrate("done");
      falconReact("breathe");
      void putEntry({ kind: "breathe", day: today, data: { pattern, minutes } });
    }, 100);
    return () => window.clearInterval(id);
  }, [running, total, today, pattern, minutes]);

  const steps = PATTERNS[pattern];
  const state = running ? breathAt(steps, elapsed) : null;
  // A soft tap at each change of phase: you can do it with your eyes shut.
  useEffect(() => {
    if (state && state.kind !== lastKind.current) {
      lastKind.current = state.kind;
      // In, hold and out feel different, so it can be done with closed eyes.
      vibrate(state.kind === "in" ? "on" : state.kind === "out" ? "off" : "tick");
    }
    if (!state) lastKind.current = "";
  }, [state]);

  const { myRole } = useUs();
  const scale = state?.scale ?? 0.8;
  const face: Face = !state ? (finished ? "love" : "calm") : state.kind === "in" ? "look" : state.kind === "out" ? "kiss" : "sleep";
  const label = state ? t(state.kind === "in" ? "breathe.in" : state.kind === "out" ? "breathe.out" : "breathe.hold") : null;
  const left = Math.max(0, Math.ceil(total - elapsed));

  return (
    <Card>
      <CardTitle icon="🫧" tone="mind">
        {t("breathe.title")}
      </CardTitle>

      <div className="breath-stage">
        <div className="breath-orb" style={{ transform: `scale(${scale})`, transition: running ? "transform 120ms linear" : "transform 600ms var(--ease-settle)" }}>
          <Bean role={myRole} face={face} size={104} bust />
        </div>
      </div>
      {(state || finished) && (
        <div className="breath-say" aria-live="polite">
          {state ? (
            <>
              <b>{label} <span className="u-num">{state.remaining}</span></b>
              <span className="u-num">{t("breathe.left", { n: `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}` })}</span>
            </>
          ) : <b style={{ fontSize: "1.25rem" }}>{t("breathe.done")}</b>}
        </div>
      )}

      {!running && (
        <>
          <div className="mt-3 grid gap-2">
            {IDS.map((id) => (
              <button
                key={id}
                onClick={() => setPattern(id)}
                aria-pressed={pattern === id}
                className={`press min-h-11 rounded-xl px-3 text-center text-[0.9375rem] font-semibold ${pattern === id ? "bg-mind text-white on-fill" : "bg-sunken text-ink-2"}`}
              >
                {t(`breathe.${id}` as Key)}
              </button>
            ))}
          </div>
          <div className="mt-2 flex gap-2">
            {MINUTES.map((m) => (
              <button
                key={m}
                onClick={() => setMinutes(m)}
                aria-pressed={minutes === m}
                className={`press min-h-11 flex-1 rounded-xl text-[0.9375rem] font-semibold ${minutes === m ? "bg-mind-soft text-mind ring-2 ring-mind" : "bg-sunken text-ink-2"}`}
              >
                {t("breathe.min", { n: m })}
              </button>
            ))}
          </div>
        </>
      )}

      <Button
        className="mt-3 w-full"
        onClick={() => {
          if (running) {
            setRunning(false);
            setElapsed(0);
          } else {
            setFinished(false);
            setElapsed(0);
            setRunning(true);
            vibrate("tap");
          }
        }}
      >
        {running ? t("breathe.stop") : t("breathe.start")}
      </Button>
    </Card>
  );
}
