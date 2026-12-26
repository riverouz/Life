// Calm sounds for falling asleep, made on the phone with Web Audio: no files to download,
// works offline. One player for the whole app, so it keeps going between tabs.

export type SoundId = "rain" | "waves" | "brown" | "fan";
export const SOUNDS: { id: SoundId; emoji: string }[] = [
  { id: "rain", emoji: "🌧️" },
  { id: "waves", emoji: "🌊" },
  { id: "brown", emoji: "🟫" },
  { id: "fan", emoji: "🌀" },
];
export const TIMERS = [15, 30, 60] as const;

/** Brown noise: a random walk, kept inside [-1, 1]. Deep and soft. */
export function fillBrown(out: Float32Array, rand: () => number = Math.random) {
  let last = 0;
  for (let i = 0; i < out.length; i++) {
    last = (last + 0.02 * (rand() * 2 - 1)) / 1.02;
    out[i] = Math.max(-1, Math.min(1, last * 3.5));
  }
}

/** Pink noise (Paul Kellet's filter): even across the ear, like steady rain. */
export function fillPink(out: Float32Array, rand: () => number = Math.random) {
  let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
  for (let i = 0; i < out.length; i++) {
    const w = rand() * 2 - 1;
    b0 = 0.99886 * b0 + w * 0.0555179;
    b1 = 0.99332 * b1 + w * 0.0750759;
    b2 = 0.969 * b2 + w * 0.153852;
    b3 = 0.8665 * b3 + w * 0.3104856;
    b4 = 0.55 * b4 + w * 0.5329522;
    b5 = -0.7616 * b5 - w * 0.016898;
    out[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11));
    b6 = w * 0.115926;
  }
}

export function fillWhite(out: Float32Array, rand: () => number = Math.random) {
  for (let i = 0; i < out.length; i++) out[i] = rand() * 2 - 1;
}

/** "12:05" for the time left on the sleep timer. */
export function clock(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

type State = { sound: SoundId | null; endsAt: number | null };
let state: State = { sound: null, endsAt: null };
const listeners = new Set<() => void>();
let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let nodes: AudioNode[] = [];
let sources: AudioScheduledSourceNode[] = [];
let stopTimer: number | undefined;

function emit(next: State) {
  state = next;
  listeners.forEach((l) => l());
}
export function soundState(): State {
  return state;
}
export function onSound(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

function noiseSource(c: AudioContext, fill: (o: Float32Array) => void): AudioBufferSourceNode {
  const buf = c.createBuffer(1, c.sampleRate * 6, c.sampleRate);
  fill(buf.getChannelData(0));
  const src = c.createBufferSource();
  src.buffer = buf;
  src.loop = true;
  return src;
}

function teardown() {
  sources.forEach((s) => {
    try {
      s.stop();
    } catch {}
  });
  nodes.forEach((n) => n.disconnect());
  sources = [];
  nodes = [];
}

export async function playSound(id: SoundId, minutes: number) {
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return false;
  ctx ??= new AC();
  if (ctx.state === "suspended") await ctx.resume();
  const c = ctx;
  teardown();
  window.clearTimeout(stopTimer);

  master = c.createGain();
  master.gain.setValueAtTime(0, c.currentTime);
  master.gain.linearRampToValueAtTime(0.5, c.currentTime + 2.5);
  master.connect(c.destination);
  nodes.push(master);

  if (id === "brown") {
    const src = noiseSource(c, fillBrown);
    src.connect(master);
    sources.push(src);
  } else if (id === "rain") {
    const src = noiseSource(c, fillPink);
    const hp = c.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.value = 350;
    const lp = c.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 7000;
    src.connect(hp).connect(lp).connect(master);
    sources.push(src);
    nodes.push(hp, lp);
  } else if (id === "fan") {
    const src = noiseSource(c, fillWhite);
    const lp = c.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 900;
    const g = c.createGain();
    g.gain.value = 0.6;
    src.connect(lp).connect(g).connect(master);
    sources.push(src);
    nodes.push(lp, g);
  } else {
    // Waves: brown noise swelling and falling on a slow tide, with a little hiss on top.
    const src = noiseSource(c, fillBrown);
    const swell = c.createGain();
    swell.gain.value = 0.55;
    const lfo = c.createOscillator();
    lfo.frequency.value = 0.09;
    const depth = c.createGain();
    depth.gain.value = 0.45;
    lfo.connect(depth).connect(swell.gain);
    const hiss = noiseSource(c, fillPink);
    const hp = c.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.value = 1500;
    const hissGain = c.createGain();
    hissGain.gain.value = 0.12;
    src.connect(swell).connect(master);
    hiss.connect(hp).connect(hissGain).connect(swell);
    sources.push(src, lfo, hiss);
    nodes.push(swell, depth, hp, hissGain);
  }
  sources.forEach((s) => s.start());

  const endsAt = Date.now() + minutes * 60_000;
  // Fade out over the last 30 seconds, then stop.
  master.gain.setValueAtTime(0.5, c.currentTime + Math.max(3, minutes * 60 - 30));
  master.gain.linearRampToValueAtTime(0, c.currentTime + minutes * 60);
  stopTimer = window.setTimeout(() => stopSound(true), minutes * 60_000 + 500);
  emit({ sound: id, endsAt });
  return true;
}

export function stopSound(now = false) {
  window.clearTimeout(stopTimer);
  if (ctx && master && !now) {
    const m = master;
    m.gain.cancelScheduledValues(ctx.currentTime);
    m.gain.setValueAtTime(m.gain.value, ctx.currentTime);
    m.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.6);
    window.setTimeout(teardown, 700);
  } else teardown();
  emit({ sound: null, endsAt: null });
}

export type MixerLevels = { rain: number; warmth: number; wind: number };
export type MixerPreset = {
  id: string;
  emoji: string;
  en: string;
  ar: string;
  levels: MixerLevels;
};
export const MIXER_PRESETS: readonly MixerPreset[] = [
  { id: "baghdad-rain", emoji: "🌧️", en: "Baghdad Rain", ar: "مطر بغداد", levels: { rain: 0.75, warmth: 0.3, wind: 0.15 } },
  { id: "cozy-night", emoji: "🔥", en: "Cozy Night", ar: "ليل دافي", levels: { rain: 0.15, warmth: 0.85, wind: 0.1 } },
  { id: "soft-breeze", emoji: "🍃", en: "Soft Breeze", ar: "نسيم هادي", levels: { rain: 0.1, warmth: 0.25, wind: 0.7 } },
  { id: "deep-sleep", emoji: "🌙", en: "Deep Sleep", ar: "نوم عميق", levels: { rain: 0.45, warmth: 0.75, wind: 0.35 } },
];
export type MixerState = { levels: MixerLevels; endsAt: number | null; active: boolean };

const ZERO_LEVELS: MixerLevels = { rain: 0, warmth: 0, wind: 0 };
let mixGains: { rain: GainNode; warmth: GainNode; wind: GainNode } | null = null;
let mixTimer: number | undefined;
let mixEndsAt: number | null = null;
let mixLevels: MixerLevels = ZERO_LEVELS;
let mixSnap: MixerState = { levels: ZERO_LEVELS, endsAt: null, active: false };
const mixListeners = new Set<() => void>();

function clamp01(n: number): number {
  return Math.max(0, Math.min(1, Number.isFinite(n) ? n : 0));
}

function emitMixer() {
  const active = mixLevels.rain > 0 || mixLevels.warmth > 0 || mixLevels.wind > 0;
  mixSnap = { levels: { ...mixLevels }, endsAt: active ? mixEndsAt : null, active };
  mixListeners.forEach((fn) => fn());
}

export function mixerState(): MixerState {
  return mixSnap;
}

export function onMixer(fn: () => void): () => void {
  mixListeners.add(fn);
  return () => {
    mixListeners.delete(fn);
  };
}

export function mixerEndsAt(): number | null {
  return mixEndsAt;
}

/** Three-layer offline Web Audio sleep mixer (Rain, Warmth, Wind) with optional fade-out timer. */
export async function setMixer(levels: MixerLevels, fadeMin?: number): Promise<boolean> {
  const rain = clamp01(levels.rain);
  const warmth = clamp01(levels.warmth);
  const wind = clamp01(levels.wind);
  if (rain === 0 && warmth === 0 && wind === 0) {
    stopMixer();
    return true;
  }
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return false;
  ctx ??= new AC();
  if (ctx.state === "suspended") await ctx.resume();
  const c = ctx;

  if (!mixGains) {
    stopSound(true);
    teardown();
    master = c.createGain();
    master.gain.setValueAtTime(0.65, c.currentTime);
    master.connect(c.destination);
    nodes.push(master);

    const rainSrc = noiseSource(c, fillPink);
    const rainHp = c.createBiquadFilter();
    rainHp.type = "highpass";
    rainHp.frequency.value = 380;
    const rainLp = c.createBiquadFilter();
    rainLp.type = "lowpass";
    rainLp.frequency.value = 6500;
    const rainGain = c.createGain();
    rainGain.gain.value = 0;
    rainSrc.connect(rainHp).connect(rainLp).connect(rainGain).connect(master);

    const warmthSrc = noiseSource(c, fillBrown);
    const warmthLp = c.createBiquadFilter();
    warmthLp.type = "lowpass";
    warmthLp.frequency.value = 420;
    const warmthGain = c.createGain();
    warmthGain.gain.value = 0;
    warmthSrc.connect(warmthLp).connect(warmthGain).connect(master);

    const windSrc = noiseSource(c, fillWhite);
    const windBp = c.createBiquadFilter();
    windBp.type = "bandpass";
    windBp.frequency.value = 520;
    windBp.Q.value = 1.4;
    const windGain = c.createGain();
    windGain.gain.value = 0;
    windSrc.connect(windBp).connect(windGain).connect(master);

    rainSrc.start();
    warmthSrc.start();
    windSrc.start();
    sources.push(rainSrc, warmthSrc, windSrc);
    nodes.push(rainHp, rainLp, rainGain, warmthLp, warmthGain, windBp, windGain);
    mixGains = { rain: rainGain, warmth: warmthGain, wind: windGain };
  }

  const now = c.currentTime;
  mixGains.rain.gain.setTargetAtTime(rain * 0.65, now, 0.08);
  mixGains.warmth.gain.setTargetAtTime(warmth * 0.85, now, 0.08);
  mixGains.wind.gain.setTargetAtTime(wind * 0.45, now, 0.08);
  mixLevels = { rain, warmth, wind };

  if (fadeMin && fadeMin > 0 && master) {
    window.clearTimeout(mixTimer);
    mixEndsAt = Date.now() + fadeMin * 60_000;
    const secs = fadeMin * 60;
    master.gain.cancelScheduledValues(now);
    master.gain.setValueAtTime(0.65, now);
    master.gain.setValueAtTime(0.65, now + Math.max(2, secs - 30));
    master.gain.linearRampToValueAtTime(0, now + secs);
    mixTimer = window.setTimeout(() => stopMixer(true), secs * 1000 + 500);
  }
  emitMixer();
  return true;
}

export function stopMixer(now = false) {
  window.clearTimeout(mixTimer);
  mixEndsAt = null;
  mixLevels = ZERO_LEVELS;
  mixGains = null;
  if (typeof window !== "undefined" && ctx && master && !now) {
    const m = master;
    m.gain.cancelScheduledValues(ctx.currentTime);
    m.gain.setValueAtTime(m.gain.value, ctx.currentTime);
    m.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.5);
    window.setTimeout(teardown, 600);
  } else {
    teardown();
  }
  emitMixer();
}

