"use client";
import { useState } from "react";
import { addDays, formatDay } from "@/lib/dates";
import { setMixer, stopMixer, TIMERS, type MixerLevels } from "@/lib/sounds";
import { Breathing } from "../../care/Breathing";
import { useSeries } from "../health/data";
import { Over } from "../parts";
import type { Us } from "../useUs";

const MIX_ZERO: MixerLevels = { rain: 0, warmth: 0, wind: 0 };

/** A minute of breathing, one tap from anywhere. Under it, the days of the week that had some, plus an ambient mixer. */
export function Calm({ us, go, close }: { us: Us; go?: number; close: () => void }) {
  const { w, today, lang } = us, ar = lang === "ar", series = useSeries(today), [done, setDone] = useState(false);
  const [mix, setMix] = useState<MixerLevels>(MIX_ZERO);
  const [timer, setTimer] = useState<number>(30);
  const days = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6)), had = days.map((d) => series?.calm.get(d) ?? 0);
  const active = mix.rain > 0 || mix.warmth > 0 || mix.wind > 0;
  const update = (k: keyof MixerLevels, v: number) => {
    const next = { ...mix, [k]: v };
    setMix(next);
    void setMixer(next, active ? undefined : timer);
  };
  const stop = () => {
    setMix(MIX_ZERO);
    stopMixer();
  };
  const rows: { k: keyof MixerLevels; label: string }[] = [
    { k: "rain", label: ar ? "مطر" : "Rain" },
    { k: "warmth", label: ar ? "دفء" : "Warmth" },
    { k: "wind", label: ar ? "ريح" : "Wind" },
  ];
  return (
    <Over title={w("st.calm")} tone="dd-calm" onClose={close}>
      <div className="dd-still"><Breathing today={today} go={go} onDone={() => setDone(true)} /></div>
      {had.some(Boolean) && <div className="dd-calms" data-new={done || undefined}>{days.map((d, i) => <span key={d} data-today={d === today || undefined}><i data-on={!!had[i] || undefined}>{had[i] ? <b className="u-num">{had[i]}</b> : null}</i>{formatDay(d, { weekday: "narrow" })}</span>)}<small>{w("st.min")}</small></div>}
      <section className="u-card" style={{ marginTop: "1rem", display: "grid", gap: "0.65rem" }}>
        <strong style={{ fontSize: "0.95rem" }}>{ar ? "أصوات النوم" : "Sleep Sound Mixer"}</strong>
        {rows.map((r) => (
          <label key={r.k} style={{ display: "grid", gridTemplateColumns: "4.5rem 1fr 2.5rem", alignItems: "center", gap: "0.5rem", fontSize: "0.875rem", fontWeight: 700 }}>
            <span>{r.label}</span>
            <input type="range" min={0} max={100} value={Math.round(mix[r.k] * 100)} onChange={(e) => update(r.k, Number(e.target.value) / 100)} />
            <span className="u-num" style={{ textAlign: "end", opacity: 0.7 }}>{Math.round(mix[r.k] * 100)}%</span>
          </label>
        ))}
        <div className="up-qchips" style={{ justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ display: "flex", gap: "0.35rem" }}>
            {TIMERS.map((m) => (
              <button key={m} type="button" aria-pressed={timer === m} style={timer === m ? { background: "var(--u-ink)", color: "var(--u-bg)" } : undefined} onClick={() => { setTimer(m); if (active) void setMixer(mix, m); }}>{m}{ar ? "د" : "m"}</button>
            ))}
          </div>
          {active && <button type="button" onClick={stop}>{ar ? "إيقاف" : "Stop"}</button>}
        </div>
      </section>
    </Over>
  );
}
