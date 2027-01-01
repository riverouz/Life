// A soft two-note chime for the moments worth hearing: the whole list closed.
// Made with Web Audio, so there is no file to load. Quiet mode silences it.

let quiet = false;
let ctx: AudioContext | null = null;

export function setChimeQuiet(on: boolean) {
  quiet = on;
}

/** The notes, in hertz, with when each starts (seconds). A rising fifth, like a small bell. */
export const CHIME_NOTES = [
  { hz: 659.25, at: 0 },
  { hz: 987.77, at: 0.14 },
] as const;

export function chime() {
  if (quiet || typeof window === "undefined") return;
  try {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    if (ctx?.state === "closed") ctx = null;
    ctx ??= new AC();
    if (ctx.state === "suspended") void ctx.resume().catch(() => {});
    const t0 = ctx.currentTime + 0.02;
    for (const n of CHIME_NOTES) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = n.hz;
      gain.gain.setValueAtTime(0.0001, t0 + n.at);
      gain.gain.exponentialRampToValueAtTime(0.07, t0 + n.at + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + n.at + 1.1);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t0 + n.at);
      osc.stop(t0 + n.at + 1.2);
    }
  } catch {
    // Audio can be blocked; the toast and the buzz still carry the moment.
  }
}
