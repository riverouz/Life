"use client";
import { nextRate, pauseVoice, playVoice, stopVoice, useVoice, useVoiceTime } from "@/lib/duo/voice";
import { clockOf } from "@/lib/duo/voice";
import { vibrate } from "@/lib/haptics";
import { Icon } from "../Icon";

/** Slim floating now-playing bar so a voice note keeps playing while scrolling or switching tabs. */
export function VoiceBar() {
  const v = useVoice();
  const time = useVoiceTime(v.id ?? "");
  if (!v.id) return null;
  return (
    <div className="up-vbar" role="region" aria-label="Voice note player">
      <button aria-label={v.on ? "Pause" : "Play"} onClick={() => { vibrate("tick"); if (v.on) pauseVoice(); else void playVoice(v.id!, v.path); }}>
        <Icon name={v.on ? "minus" : "spark"} className="size-4" />
      </button>
      <span className="up-vbar-time u-num" dir="ltr">{clockOf(time)}</span>
      <button aria-label="Speed" className="u-num" dir="ltr" onClick={() => { vibrate("tick"); nextRate(); }}>{v.rate}×</button>
      <button aria-label="Close" onClick={() => { vibrate("off"); stopVoice(); }}><Icon name="close" className="size-4" /></button>
    </div>
  );
}
