import { useSyncExternalStore } from "react";
import { installedAndroid } from "../appUpdate";
import { onPhotoCleanup, photoUrl } from "./store";

/** Voice messages: recording one, and playing one at a time. */
export const MAX_SECS = 300;
export const BARS = 32;
export type Take = { blob: Blob; secs: number; bars: number[] };
export type Recording = { stop: () => Promise<Take | null>; drop: () => void };

/** Loudness readings squeezed into a fixed number of bars, 4 to 99, so a quiet voice still shows its shape. */
export function toBars(levels: readonly number[], n = BARS): number[] {
  if (!levels.length) return Array.from({ length: n }, () => 4);
  const top = Math.max(0.02, ...levels);
  return Array.from({ length: n }, (_, i) => {
    const from = Math.floor((i * levels.length) / n), to = Math.max(from + 1, Math.floor(((i + 1) * levels.length) / n));
    return Math.max(4, Math.min(99, Math.round(99 * Math.sqrt(Math.max(...levels.slice(from, to)) / top))));
  });
}
export const clockOf = (secs: number): string => {
  const s = Number.isFinite(secs) && secs > 0 ? secs : 0;
  return `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
};
/** What a post says about its recording, whatever else might be in there. */
export function readMeta(meta: Record<string, unknown> | null | undefined): { secs: number; bars: number[] } {
  const m = meta ?? {};
  const secs = Number(m.secs);
  const bars = Array.isArray(m.bars)
    ? m.bars.map(Number).filter((x) => Number.isFinite(x) && x >= 0 && x <= 100).slice(0, 60)
    : [];
  return { secs: Number.isFinite(secs) && secs > 0 ? Math.min(secs, MAX_SECS + 5) : 0, bars: bars.length ? bars : toBars([]) };
}

/** Why there is no recording: the shell on this phone is too old to ask for the microphone, or the answer was no. */
export type NoMic = "old" | "no";
export async function record(onLevel: (level: number) => void): Promise<Recording | NoMic> {
  const shell = installedAndroid(navigator.userAgent);
  if (shell !== null && shell < 16) return "old";
  if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") return "no";
  let mic: MediaStream;
  try {
    mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
  } catch {
    return "no";
  }
  stopVoice();
  const type = ["audio/mp4", "audio/webm;codecs=opus", "audio/ogg;codecs=opus"].find((t) => MediaRecorder.isTypeSupported(t));
  let rec: MediaRecorder;
  try {
    rec = new MediaRecorder(mic, { ...(type ? { mimeType: type } : null), audioBitsPerSecond: 32_000 });
  } catch {
    mic.getTracks().forEach((t) => t.stop());
    return "no";
  }
  const parts: Blob[] = [];
  rec.ondataavailable = (e) => { if (e.data.size) parts.push(e.data); };
  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  let ear: AudioContext | null = null;
  let hear: AnalyserNode | null = null;
  try {
    ear = AudioCtx ? new AudioCtx() : null;
    if (ear?.state === "suspended") void ear.resume().catch(() => {});
    hear = ear ? ear.createAnalyser() : null;
    if (ear && hear) {
      hear.fftSize = 1024;
      ear.createMediaStreamSource(mic).connect(hear);
    }
  } catch {
    void ear?.close().catch(() => {});
    ear = null;
    hear = null;
  }
  const wave = hear ? new Float32Array(hear.fftSize) : null;
  const levels: number[] = [];
  const watch = setInterval(() => {
    if (!hear || !wave) { levels.push(0.1); onLevel(0.1); return; }
    hear.getFloatTimeDomainData(wave);
    const level = Math.sqrt(wave.reduce((a, x) => a + x * x, 0) / wave.length);
    levels.push(level);
    onLevel(level);
  }, 80);
  const from = performance.now();
  try {
    rec.start();
  } catch {
    clearInterval(watch);
    mic.getTracks().forEach((t) => t.stop());
    void ear?.close().catch(() => {});
    return "no";
  }
  // Lets go of the microphone at once, so the phone's own light goes out.
  const end = () => {
    clearInterval(watch);
    mic.getTracks().forEach((t) => t.stop());
    void ear?.close().catch(() => {});
  };
  return {
    stop: () => new Promise((done) => {
      const secs = Math.round((performance.now() - from) / 100) / 10;
      rec.onstop = () => {
        end();
        const blob = new Blob(parts, { type: (rec.mimeType || type || "audio/webm").split(";")[0] });
        done(blob.size ? { blob, secs, bars: toBars(levels) } : null);
      };
      if (rec.state === "inactive") rec.onstop(new Event("stop"));
      else rec.stop();
    }),
    drop: () => {
      rec.ondataavailable = null;
      if (rec.state !== "inactive") rec.stop();
      end();
    },
  };
}

// ------------------------------------------------------------------ playing
/** `at` is in seconds. `id` is the post being played or paused halfway. */
export type Playing = { id: string | null; on: boolean; at: number; path?: string | null };
export type VoiceState = { id: string | null; on: boolean; rate: number; path: string | null };
const REST: Playing = { id: null, on: false, at: 0, path: null };
let now = REST;
let audio: HTMLAudioElement | null = null;
let tick: ReturnType<typeof setInterval> | undefined;
let onEnd: ((id: string) => void) | null = null;
const subs = new Set<() => void>();
const timeSubs = new Map<string, Set<() => void>>();
let stateSnap: VoiceState = { id: null, on: false, rate: 1, path: null };
function tell(next: Playing, forceState = false) {
  const prev = now;
  now = next;
  const r = voiceRate();
  if (forceState || prev.id !== next.id || prev.on !== next.on || prev.path !== next.path || stateSnap.rate !== r) {
    stateSnap = { id: next.id, on: next.on, rate: r, path: next.path ?? null };
    subs.forEach((f) => f());
  }
  if (prev.id && prev.id !== next.id) timeSubs.get(prev.id)?.forEach((f) => f());
  if (next.id) timeSubs.get(next.id)?.forEach((f) => f());
}
/** Called when one plays to its end: the chat plays the next one if it follows directly. */
export function whenEnded(f: ((id: string) => void) | null): void {
  onEnd = f;
}
const RATES = [1, 1.5, 2] as const;
const RATE = "life-voice-rate";
let rate: number | undefined;
/** How fast voice messages play on this phone. */
export const voiceRate = (): number => {
  if (rate === undefined) try { rate = RATES.find((r) => String(r) === localStorage.getItem(RATE)) ?? 1; } catch { rate = 1; }
  return rate;
};
export function nextRate(): void {
  rate = RATES[(RATES.findIndex((r) => r === voiceRate()) + 1) % RATES.length];
  try { localStorage.setItem(RATE, String(rate)); } catch {}
  if (audio) audio.defaultPlaybackRate = audio.playbackRate = rate;
  tell({ ...now }, true);
}
function player(): HTMLAudioElement {
  if (audio) return audio;
  audio = new Audio();
  audio.preload = "auto";
  audio.defaultPlaybackRate = voiceRate();
  audio.onended = () => {
    clearInterval(tick);
    const { id } = now;
    tell(REST);
    if (id) onEnd?.(id);
  };
  audio.onpause = () => {
    clearInterval(tick);
    if (now.on) tell({ ...now, on: false });
  };
  return audio;
}
/** Seek safely once metadata is available so mobile Safari/WebView never resets currentTime to 0. */
function seekWhenReady(a: HTMLAudioElement, from: number): void {
  if (!(from > 0.05)) return;
  if (a.readyState >= 1) {
    if (Math.abs(a.currentTime - from) > 0.05) a.currentTime = from;
    return;
  }
  const onMeta = () => {
    a.removeEventListener("loadedmetadata", onMeta);
    try { a.currentTime = from; } catch {}
  };
  a.addEventListener("loadedmetadata", onMeta, { once: true });
}
/** Plays from `at`, or where it was left. False when the file can't be opened. */
export async function playVoice(id: string, path: string | null, at?: number): Promise<boolean> {
  const a = player(), same = now.id === id;
  const from = at ?? (same ? now.at : 0);
  if (!same) {
    a.pause();
    tell({ id, on: true, at: from, path });
    const url = path ? await photoUrl(path) : null;
    if (now.id !== id) return true; // another one was tapped meanwhile
    if (!url) return tell(REST), false;
    a.src = url;
    seekWhenReady(a, from);
  } else if (Math.abs(a.currentTime - from) > 0.05) {
    seekWhenReady(a, from);
  }
  try {
    await a.play();
  } catch (e) {
    if ((e as Error).name === "AbortError") return true;
    return tell(REST), false;
  }
  tell({ id, on: true, at: from, path });
  clearInterval(tick);
  tick = setInterval(() => now.on && tell({ ...now, at: a.currentTime }), 100);
  return true;
}
export function pauseVoice(): void {
  if (audio) tell({ ...now, on: false, at: audio.currentTime });
  audio?.pause();
}
export function stopVoice(): void {
  clearInterval(tick);
  audio?.pause();
  tell(REST);
}
onPhotoCleanup((path) => {
  if (!path || (now.path && now.path === path)) stopVoice();
});
export const peekVoice = (): Playing => now;
const SERVER_STATE: VoiceState = { id: null, on: false, rate: 1, path: null };
/** Subscribes only to active id, play/pause state, and speed (does NOT tick at 10Hz). */
export const useVoice = (): VoiceState => useSyncExternalStore((f) => (subs.add(f), () => void subs.delete(f)), () => stateSnap, () => SERVER_STATE);
/** Subscribes to playback progress (seconds) ONLY for the matching voice note id. */
export const useVoiceTime = (id: string): number => useSyncExternalStore(
  (f) => {
    const set = timeSubs.get(id) ?? new Set();
    set.add(f);
    timeSubs.set(id, set);
    return () => { set.delete(f); if (!set.size) timeSubs.delete(id); };
  },
  () => (now.id === id ? now.at : 0),
  () => 0,
);
