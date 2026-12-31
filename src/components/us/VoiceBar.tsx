"use client";
import { useEffect, useState, useSyncExternalStore } from "react";
import { show } from "@/lib/duo/overlay";
import { peekDuo } from "@/lib/duo/store";
import { clockOf, nextRate, pauseVoice, playVoice, readMeta, stopVoice, useVoice, useVoiceTime } from "@/lib/duo/voice";
import { vibrate } from "@/lib/haptics";
import { clock, mixerState, onMixer, stopMixer, type MixerState } from "@/lib/sounds";
import { useI18n } from "@/lib/useI18n";
import { Icon } from "../Icon";

const SERVER_MIXER_SNAP: MixerState = { levels: { rain: 0, warmth: 0, wind: 0 }, endsAt: null, active: false };

/** Slim floating now-playing bar for voice notes AND active Sleep Mixer sessions across tabs. */
export function VoiceBar() {
  const { lang } = useI18n();
  const ar = lang === "ar";
  const v = useVoice();
  const time = useVoiceTime(v.id ?? "");
  const mixer = useSyncExternalStore(onMixer, mixerState, () => SERVER_MIXER_SNAP);
  const [now, setNow] = useState(0);

  useEffect(() => {
    if (v.id || !mixer.active || !mixer.endsAt) return;
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [v.id, mixer.active, mixer.endsAt]);

  if (v.id) {
    const post = peekDuo().posts.find((p) => p.id === v.id);
    const total = Math.max(1, post ? readMeta(post.meta).secs : time || 1);
    return (
      <div className="up-vbar st-vbar" role="region" aria-label={ar ? "مشغل الرسالة الصوتية" : "Voice note player"}>
        <button
          type="button"
          data-paper
          aria-label={v.on ? (ar ? "إيقاف مؤقت" : "Pause") : (ar ? "تشغيل" : "Play")}
          onClick={() => { vibrate("tick"); if (v.on) pauseVoice(); else void playVoice(v.id!, v.path); }}
        >
          {v.on ? (
            <svg viewBox="0 0 16 16" width={15} height={15} aria-hidden><rect x={3} y={2.5} width={3.5} height={11} rx={1} fill="currentColor" /><rect x={9.5} y={2.5} width={3.5} height={11} rx={1} fill="currentColor" /></svg>
          ) : (
            <svg viewBox="0 0 16 16" width={15} height={15} aria-hidden><path d="M4 2.6l9.2 5.4L4 13.4Z" fill="currentColor" /></svg>
          )}
        </button>
        <progress
          className="st-vbar-prog"
          dir="ltr"
          style={{ cursor: "pointer" }}
          value={Math.min(time, total)}
          max={total}
          aria-label={ar ? "تقدم الصوت" : "Voice playback progress"}
          onClick={(e) => {
            const r = e.currentTarget.getBoundingClientRect();
            if (r.width <= 0) return;
            const frac = Math.max(0, Math.min(0.98, (e.clientX - r.left) / r.width));
            vibrate("tick");
            void playVoice(v.id!, v.path, frac * total);
          }}
        />
        <span className="up-vbar-time u-num" dir="ltr">{clockOf(time)}</span>
        <button type="button" data-paper aria-label={ar ? "السرعة" : "Speed"} className="u-num" dir="ltr" onClick={() => { vibrate("tick"); nextRate(); }}>{v.rate}×</button>
        <button type="button" data-paper aria-label={ar ? "إغلاق" : "Close"} onClick={() => { vibrate("off"); stopVoice(); }}><Icon name="close" className="size-4" /></button>
      </div>
    );
  }

  if (mixer.active) {
    const remaining = mixer.endsAt && now > 0 ? Math.max(0, mixer.endsAt - now) : null;
    return (
      <div className="st-mixer-pill st-paper" data-paper role="region" aria-label={ar ? "أصوات النوم قيد التشغيل" : "Sleep Sound Mixer playing"}>
        <button type="button" data-paper className="u-grow" style={{ display: "flex", alignItems: "center", gap: "0.45rem", textAlign: "start" }} onClick={() => { vibrate("tap"); show({ k: "calm" }); }}>
          <span aria-hidden>🌙</span>
          <b>{ar ? "أصوات النوم" : "Sleep Mixer"}</b>
          {remaining !== null && <span className="u-num" dir="ltr" style={{ opacity: 0.75 }}>{clock(remaining)}</span>}
        </button>
        <button type="button" data-paper className="st-chip-btn" style={{ minHeight: "1.95rem", paddingInline: "0.65rem" }} aria-label={ar ? "إيقاف الأصوات" : "Stop Sleep Mixer"} onClick={() => { vibrate("off"); stopMixer(); }}>
          {ar ? "إيقاف" : "Stop"}
        </button>
      </div>
    );
  }

  return null;
}
