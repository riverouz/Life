import type { Haptic } from "./haptics";

/**
 * Small sounds under the finger, off until they're switched on in Settings. Each is made on the spot with
 * Web Audio: a soft drop that bends up or down, never longer than a blink, and quiet enough for a room.
 */
type Drop = { at: number; from: number; to: number; ms: number; loud: number };
export const SOUNDS: Record<Haptic, Drop[]> = {
  tick: [{ at: 0, from: 1250, to: 950, ms: 22, loud: 0.022 }],
  tap: [{ at: 0, from: 420, to: 640, ms: 42, loud: 0.05 }],
  on: [{ at: 0, from: 440, to: 520, ms: 40, loud: 0.045 }, { at: 0.055, from: 660, to: 780, ms: 60, loud: 0.05 }],
  off: [{ at: 0, from: 560, to: 380, ms: 60, loud: 0.045 }],
  edge: [{ at: 0, from: 200, to: 150, ms: 60, loud: 0.07 }],
  confirm: [{ at: 0, from: 380, to: 820, ms: 80, loud: 0.05 }],
  done: [{ at: 0, from: 523, to: 523, ms: 120, loud: 0.05 }, { at: 0.08, from: 659, to: 659, ms: 120, loud: 0.05 }, { at: 0.16, from: 784, to: 784, ms: 240, loud: 0.055 }],
  warn: [{ at: 0, from: 330, to: 250, ms: 90, loud: 0.055 }, { at: 0.11, from: 290, to: 210, ms: 110, loud: 0.055 }],
};

let ctx: AudioContext | null = null;
function getAudioCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return null;
  if (ctx?.state === "closed") ctx = null;
  ctx ??= new AC({ latencyHint: "interactive" });
  if (ctx.state === "suspended") void ctx.resume().catch(() => {});
  return ctx;
}

export function click(kind: Haptic): void {
  try {
    const audio = getAudioCtx();
    if (!audio) return;
    const t0 = audio.currentTime + 0.002;
    for (const d of SOUNDS[kind]) {
      const osc = audio.createOscillator(), gain = audio.createGain(), t = t0 + d.at, end = t + d.ms / 1000;
      osc.type = "sine";
      osc.frequency.setValueAtTime(d.from, t);
      osc.frequency.exponentialRampToValueAtTime(d.to, end);
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(d.loud, t + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.0001, end);
      osc.connect(gain).connect(audio.destination);
      osc.start(t);
      osc.stop(end + 0.01);
    }
  } catch {
    // Sound can be blocked; the press still shows and is still felt.
  }
}

const PENTATONIC = [523.25, 587.33, 659.25, 783.99, 880, 1046.5];
/** Gentle rising pentatonic droplet chime played when logging water. */
export function playWaterChime(step: number): void {
  try {
    const audio = getAudioCtx();
    if (!audio) return;
    const safeStep = Number.isFinite(step) ? Math.max(0, Math.floor(step)) : 0;
    const freq = PENTATONIC[safeStep % PENTATONIC.length];
    const t = audio.currentTime + 0.002;
    const osc = audio.createOscillator(), gain = audio.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, t);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.03, t + 0.14);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.05, t + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
    osc.connect(gain).connect(audio.destination);
    osc.start(t);
    osc.stop(t + 0.24);
  } catch {}
}
