"use client";
import { useEffect, useState, useSyncExternalStore, type CSSProperties } from "react";
import { addDays, formatDay } from "@/lib/dates";
import { vibrate } from "@/lib/haptics";
import { clock, MIXER_PRESETS, mixerState, onMixer, setMixer, stopMixer, TIMERS, type MixerLevels, type MixerState } from "@/lib/sounds";
import { Breathing } from "../../care/Breathing";
import { useSeries } from "../health/data";
import { Over } from "../parts";
import type { Us } from "../useUs";

const SERVER_MIXER_SNAP: MixerState = { levels: { rain: 0, warmth: 0, wind: 0 }, endsAt: null, active: false };

/** A minute of breathing, one tap from anywhere. Under it, the days of the week that had some, plus a persistent ambient mixer. */
export function Calm({ us, go, close }: { us: Us; go?: number; close: () => void }) {
  const { w, today, lang } = us, ar = lang === "ar", series = useSeries(today), [done, setDone] = useState(false);
  const mixer = useSyncExternalStore(onMixer, mixerState, () => SERVER_MIXER_SNAP);
  const [timer, setTimer] = useState<number>(30);
  const [now, setNow] = useState(() => Date.now());
  const days = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6)), had = days.map((d) => series?.calm.get(d) ?? 0);

  useEffect(() => {
    if (!mixer.active || !mixer.endsAt) return;
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [mixer.active, mixer.endsAt]);

  const mix = mixer.levels;
  const active = mixer.active;
  const update = (k: keyof MixerLevels, v: number) => {
    const next = { ...mix, [k]: v };
    void setMixer(next, active ? undefined : timer);
  };
  const stop = () => {
    vibrate("off");
    stopMixer();
  };
  const rows: { k: keyof MixerLevels; label: string; emoji: string }[] = [
    { k: "rain", label: ar ? "مطر" : "Rain", emoji: "🌧️" },
    { k: "warmth", label: ar ? "دفء" : "Warmth", emoji: "🔥" },
    { k: "wind", label: ar ? "ريح" : "Wind", emoji: "🍃" },
  ];
  const remaining = mixer.endsAt ? Math.max(0, mixer.endsAt - now) : 0;

  return (
    <Over title={w("st.calm")} tone="dd-calm" onClose={close}>
      <div className="dd-still"><Breathing today={today} go={go} onDone={() => setDone(true)} /></div>
      {had.some(Boolean) && <div className="dd-calms" data-new={done || undefined}>{days.map((d, i) => <span key={d} data-today={d === today || undefined}><i data-on={!!had[i] || undefined}>{had[i] ? <b className="u-num">{had[i]}</b> : null}</i>{formatDay(d, { weekday: "narrow" })}</span>)}<small>{w("st.min")}</small></div>}
      <section className="st-paper st-mixer" data-paper>
        <div className="st-mixer-head">
          <strong>{ar ? "أصوات النوم" : "Sleep Sound Mixer"}</strong>
          {active && mixer.endsAt && (
            <span className="st-mixer-timer u-num" dir="ltr" role="status">{clock(remaining)}</span>
          )}
        </div>
        <div className="st-mixer-presets" role="group" aria-label={ar ? "مزجات جاهزة" : "Sound presets"}>
          {MIXER_PRESETS.map((p) => {
            const on = active && Math.abs(mix.rain - p.levels.rain) < 0.03 && Math.abs(mix.warmth - p.levels.warmth) < 0.03 && Math.abs(mix.wind - p.levels.wind) < 0.03;
            return (
              <button
                key={p.id}
                type="button"
                className="st-paper"
                data-paper
                aria-pressed={on}
                onClick={() => { vibrate("tap"); void setMixer(p.levels, timer); }}
              >
                <span aria-hidden>{p.emoji}</span>
                <span>{ar ? p.ar : p.en}</span>
              </button>
            );
          })}
        </div>
        {rows.map((r) => {
          const pct = Math.round(mix[r.k] * 100);
          return (
            <label key={r.k} className="st-mixer-row">
              <span><span aria-hidden>{r.emoji}</span> {r.label}</span>
              <input
                type="range"
                className="st-mixer-range"
                min={0}
                max={100}
                value={pct}
                aria-valuetext={`${pct}%`}
                style={{ "--attr-min": 0, "--attr-max": 100, "--control-value": pct } as CSSProperties}
                onChange={(e) => update(r.k, Number(e.target.value) / 100)}
              />
              <span className="u-num" dir="ltr">{pct}%</span>
            </label>
          );
        })}
        <div className="up-qchips" style={{ justifyContent: "space-between", alignItems: "center", margin: 0 }}>
          <div style={{ display: "flex", gap: "0.35rem" }}>
            {TIMERS.map((m) => (
              <button key={m} type="button" aria-pressed={timer === m} style={timer === m ? { background: "var(--u-ink)", color: "var(--u-bg)" } : undefined} onClick={() => { vibrate("tick"); setTimer(m); if (active) void setMixer(mix, m); }}>{m}{ar ? "د" : "m"}</button>
            ))}
          </div>
          {active && <button type="button" onClick={stop}>{ar ? "إيقاف" : "Stop"}</button>}
        </div>
      </section>
    </Over>
  );
}
