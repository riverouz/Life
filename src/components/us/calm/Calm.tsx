"use client";
import { useState } from "react";
import { addDays, formatDay } from "@/lib/dates";
import { Breathing } from "../../care/Breathing";
import { useSeries } from "../health/data";
import { Over } from "../parts";
import type { Us } from "../useUs";

/** A minute of breathing, one tap from anywhere. Under it, the days of the week that had some. */
export function Calm({ us, go, close }: { us: Us; go?: number; close: () => void }) {
  const { w, today } = us, series = useSeries(today), [done, setDone] = useState(false);
  const days = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6)), had = days.map((d) => series?.calm.get(d) ?? 0);
  return (
    <Over title={w("st.calm")} tone="dd-calm" onClose={close}>
      <div className="dd-still"><Breathing today={today} go={go} onDone={() => setDone(true)} /></div>
      {had.some(Boolean) && <div className="dd-calms" data-new={done || undefined}>{days.map((d, i) => <span key={d} data-today={d === today || undefined}><i data-on={!!had[i] || undefined}>{had[i] ? <b className="u-num">{had[i]}</b> : null}</i>{formatDay(d, { weekday: "narrow" })}</span>)}<small>{w("st.min")}</small></div>}
    </Over>
  );
}
