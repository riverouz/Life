"use client";

import { useSyncExternalStore } from "react";

// Rest timer between sets. Lives outside React so it survives closing the sheet,
// switching tabs, and pages Next keeps alive in the background.

export const DEFAULT_REST_S = 90;

let endsAt: number | null = null;
let ticker: ReturnType<typeof setInterval> | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

function tick() {
  if (endsAt != null && Date.now() >= endsAt) {
    endsAt = null;
    try {
      navigator.vibrate?.([200, 100, 200]);
    } catch {}
  }
  if (endsAt == null && ticker) {
    clearInterval(ticker);
    ticker = null;
  }
  emit();
}

export function startRest(seconds = DEFAULT_REST_S) {
  endsAt = Date.now() + seconds * 1000;
  ticker ??= setInterval(tick, 250);
  emit();
}

export function addRest(seconds: number) {
  if (endsAt != null) endsAt += seconds * 1000;
  emit();
}

export function stopRest() {
  endsAt = null;
  tick();
}

/** Seconds of rest left, or null when no timer is running. */
export function useRestLeft(): number | null {
  return useSyncExternalStore(
    (cb) => (listeners.add(cb), () => listeners.delete(cb)),
    () => (endsAt == null ? null : Math.max(0, Math.ceil((endsAt - Date.now()) / 1000))),
    () => null,
  );
}

export const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
