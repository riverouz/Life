"use client";

import { useSyncExternalStore } from "react";
import { vibrate } from "./haptics";

// Rest timer between sets. Lives outside React so it survives closing the sheet,
// switching tabs, and pages Next keeps alive in the background.

export const DEFAULT_REST_S = 90;
const DONE_HOLD_MS = 220;

let endsAt: number | null = null;
let totalMs = DEFAULT_REST_S * 1000;
let doneUntil: number | null = null;
let counted = 0;
let ticker: ReturnType<typeof setInterval> | null = null;
let cached: RestView | null = null;
const listeners = new Set<() => void>();
const emit = () => {
  cached = restView();
  listeners.forEach((l) => l());
};

export interface RestView {
  left: number;
  /** 0 at the start, 1 when the ring is full. */
  progress: number;
}

export function restView(now = Date.now()): RestView | null {
  if (endsAt != null) {
    const leftMs = Math.max(0, endsAt - now);
    const progress = totalMs <= 0 ? 1 : 1 - leftMs / totalMs;
    return { left: Math.ceil(leftMs / 1000), progress: Math.min(1, Math.max(0, progress)) };
  }
  if (doneUntil != null && now < doneUntil) return { left: 0, progress: 1 };
  return null;
}

function tick() {
  const now = Date.now();
  if (endsAt != null && now >= endsAt) {
    endsAt = null;
    doneUntil = now + DONE_HOLD_MS;
    vibrate("done");
  }
  // The last three seconds are counted down in the hand, so nobody has to look.
  const left = endsAt == null ? 0 : Math.ceil((endsAt - now) / 1000);
  if (left && left <= 3 && left !== counted) vibrate("tick");
  counted = left;
  if (doneUntil != null && now >= doneUntil) doneUntil = null;
  if (endsAt == null && doneUntil == null && ticker) {
    clearInterval(ticker);
    ticker = null;
  }
  emit();
}

export function startRest(seconds = DEFAULT_REST_S) {
  totalMs = Math.max(1, seconds) * 1000;
  endsAt = Date.now() + totalMs;
  doneUntil = null;
  ticker ??= setInterval(tick, 100);
  emit();
}

export function addRest(seconds: number) {
  if (endsAt == null) return;
  const now = Date.now();
  const extra = seconds * 1000;
  const nextEnds = endsAt + extra;
  if (nextEnds <= now) {
    endsAt = now;
    tick();
    return;
  }
  endsAt = nextEnds;
  if (extra > 0) totalMs += extra;
  else totalMs = Math.max(1000, endsAt - now, totalMs);
  emit();
}

export function stopRest() {
  endsAt = null;
  doneUntil = null;
  tick();
}

/** Seconds left and how full the ring is, or null when the timer is gone. */
export function useRest(): RestView | null {
  return useSyncExternalStore(
    (cb) => (listeners.add(cb), () => listeners.delete(cb)),
    () => cached,
    () => null,
  );
}

export const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
