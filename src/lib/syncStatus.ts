"use client";

import { useSyncExternalStore } from "react";

export interface SyncState {
  configured: boolean; // Supabase env vars present
  email: string | null; // signed-in account
  phase: "idle" | "syncing" | "error" | "offline";
  lastSyncedAt: string | null;
  error: string | null;
  /** Server tables that don't exist yet (the database update isn't applied), so those logs stay on the phone. */
  missing: string[];
  /** Rows the server refused; they stay on the phone. */
  refused: number;
  /** Whether the phone has looked for a signed-in account yet, so nothing says "not backed up" too early. */
  checked: boolean;
}

const INITIAL: SyncState = { configured: false, email: null, phase: "idle", lastSyncedAt: null, error: null, missing: [], refused: 0, checked: false };
let state = INITIAL;
const listeners = new Set<() => void>();

export function setSyncState(patch: Partial<SyncState>) {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
}

export function useSyncState(): SyncState {
  return useSyncExternalStore(
    (cb) => (listeners.add(cb), () => listeners.delete(cb)),
    () => state,
    () => INITIAL,
  );
}

/**
 * Signing out on purpose empties this phone. The server can also end a sign-in by itself (it ran out, or was
 * renewed twice), and then everything here stays: it may hold what was never backed up.
 */
let leaving = false;
export const leaveOnPurpose = (): void => void (leaving = true);
/** Whether this sign-out was asked for. Answers once. */
export function leftOnPurpose(): boolean {
  const was = leaving;
  leaving = false;
  return was;
}

let runner: (() => void) | null = null;
export function setSyncRunner(fn: (() => void) | null) {
  runner = fn;
}
/** Ask the sync loop to run now (no-op when signed out / not configured). */
export function requestSync() {
  runner?.();
}

/** Resolves once the sync loop is idle again (or after `maxMs`): for pull-to-refresh. */
export async function syncSettled(maxMs = 6000) {
  const end = Date.now() + maxMs;
  await new Promise((r) => setTimeout(r, 150));
  while (state.phase === "syncing" && Date.now() < end) await new Promise((r) => setTimeout(r, 100));
}
