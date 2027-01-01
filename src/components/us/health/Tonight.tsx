"use client";
import { useMemo, useState } from "react";
import { asleepBy } from "@/lib/calm";
import { bedTimes, timeOf } from "@/lib/bedTimes";
import { addDays } from "@/lib/dates";
import { updatePrefs } from "@/lib/entries";
import { vibrate } from "@/lib/haptics";
import { usePrefs, useWatchDays } from "@/lib/hooks";
import { shiftTime } from "@/lib/prefs";
import { clock } from "@/lib/log";
import { Icon } from "../../Icon";
import { Moon, Stars } from "../night/art";
import { Num } from "../log/Stepper";
import { Pan } from "../parts";
import type { Us } from "../useUs";
import { useGoals } from "./data";

/** When to be asleep tonight, from the goal somebody set and the hour they get up. Both can be changed right here. */
export function Tonight({ us }: { us: Us }) {
  const { w, today } = us, prefs = usePrefs(), goal = useGoals().sleep ?? 7, [open, setOpen] = useState(false);
  const watch = useWatchDays(addDays(today, -14)), usual = useMemo(() => (watch ? bedTimes(watch, today, 14) : null), [watch, today]);
  const up = (by: number) => () => void updatePrefs((p) => ({ wake: shiftTime(p.wake, by) }));
  return (
    <>
      <button type="button" className="dd-tonight st-paper" data-paper onClick={() => { vibrate("tap"); setOpen(true); }}>
        <svg viewBox="0 0 120 96" aria-hidden><Stars at={[[14, 22], [34, 62], [48, 14]]} /><Moon x={84} y={38} r={24} /></svg>
        <span><small>{w("tonight.by")}</small><b className="u-big u-num" dir="ltr">{asleepBy(prefs.wake, goal)}</b></span>
        <span className="dd-up"><Icon name="sunrise" className="size-6" /><b className="u-num" dir="ltr">{prefs.wake}</b><em><Icon name="moon" className="size-5" /><span className="u-num" dir="ltr">{clock(goal)}</span></em></span>
      </button>
      {open && (
        <Pan title={w("tonight")} onClose={() => setOpen(false)}>
          <div className="hh-aim">
            <Num wide icon="sunrise" title={w("tonight.up")} value={prefs.wake} tone="u-mist" onMinus={up(-15)} onPlus={up(15)} />
            <Num wide icon="moon" title={w("aim")} value={clock(goal)} tone="u-mist" onMinus={goal > 4 ? () => void updatePrefs((p) => ({ goals: { ...p.goals, sleep: Math.max(4, Math.round((goal - 0.25) * 100) / 100) } })) : null} onPlus={goal < 12 ? () => void updatePrefs((p) => ({ goals: { ...p.goals, sleep: Math.min(12, Math.round((goal + 0.25) * 100) / 100) } })) : null} />
            <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: "0.45rem" }}>
              {[7, 7.5, 8, 8.5].map((g) => (
                <button
                  key={g}
                  type="button"
                  className="st-chip-btn"
                  data-paper
                  aria-pressed={goal === g}
                  onClick={() => { vibrate("tick"); void updatePrefs((p) => ({ goals: { ...p.goals, sleep: g } })); }}
                >
                  <bdi dir="ltr">{clock(g)}</bdi>
                </button>
              ))}
            </div>
            {usual && <p><Icon name="repeat" className="size-6" /><span className="u-grow">{w("aim.usual")}</span><b className="u-num" dir="ltr">{timeOf(usual.from)} – {timeOf(usual.to)}</b></p>}
            <button type="button" data-paper className="u-btn" onClick={() => setOpen(false)}>{w("done")}</button>
          </div>
        </Pan>
      )}
    </>
  );
}
