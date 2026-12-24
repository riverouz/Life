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

  const word = (id: BreathPatternId) => t(`breathe.${id}` as Key).split(" · ");
  return (
    <section className="z-breath" data-on={running || undefined}>
      <div className="breath-stage">
        <div className="breath-orb" style={{ transform: `scale(${scale})`, transition: running ? "transform 120ms linear" : "transform 600ms var(--ease-settle)" }}>
          <Bean role={myRole} face={face} size={104} bust />
        </div>
      </div>
      {state || finished ? (
        <div className="breath-say" aria-live="polite">
          {state ? (
            <>
              <b>{label} <span className="u-num">{state.remaining}</span></b>
              <span className="u-num">{t("breathe.left", { n: `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}` })}</span>
            </>
          ) : <b className="u-h2">{t("breathe.done")}</b>}
        </div>
      ) : <div className="breath-say"><b>{word(pattern)[0]}</b><span>{word(pattern).slice(1).join(" · ")}</span></div>}
      {!running && (
        <>
          <div className="w-tabs z-tabs" role="radiogroup" aria-label={t("breathe.title")}>{IDS.map((id) => <button key={id} role="radio" aria-checked={pattern === id} onClick={() => { vibrate("tick"); setPattern(id); setFinished(false); }}>{word(id)[0]}</button>)}</div>
          <div className="z-mins" role="radiogroup" aria-label={t("snd.timer")}>{MINUTES.map((m) => <button key={m} role="radio" aria-checked={minutes === m} onClick={() => { vibrate("tick"); setMinutes(m); }}>{t("snd.min", { n: m })}</button>)}</div>
        </>
      )}
      <button
        className="u-btn"
        onClick={() => {
          setElapsed(0);
          setRunning(!running);
          if (!running) { setFinished(false); vibrate("tap"); }
        }}
      >
        {running ? t("breathe.stop") : t("breathe.start")}
      </button>
    </section>
  );
}
