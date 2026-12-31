"use client";

import { useSyncExternalStore } from "react";
import { installedAndroid } from "./appUpdate";
import { addDays, DEFAULT_TZ, todayIn, zonedTime } from "./dates";
import { db } from "./db";
import { importFrom, type HcSleep, type HcValue, type HcWorkout } from "./health";
import { applyHealth, type HealthBatch, type ImportResult } from "./healthImport";

// The only file that talks to Health Connect. It runs inside the Android app
// (a Capacitor shell around the live site); in a normal browser it stays idle.

type HealthApi = (typeof import("@capgo/capacitor-health"))["Health"];
type ReadType = "sleep" | "workouts" | "steps" | "weight" | "restingHeartRate" | "distance" | "oxygenSaturation" | "bodyFat";
const BASE: ReadType[] = ["sleep", "workouts", "steps", "weight", "restingHeartRate"];
/** Declared in the Android manifest from build 11 on. Asking an older build for them would fail. */
const SINCE_11: ReadType[] = ["distance", "oxygenSaturation", "bodyFat"];
const NEW_KINDS_BUILD = 11;
const hasNewKinds = () => typeof navigator !== "undefined" && (installedAndroid(navigator.userAgent) ?? 0) >= NEW_KINDS_BUILD;
/** What this install can read. */
const readList = (): ReadType[] => (hasNewKinds() ? [...BASE, ...SINCE_11] : BASE);
/** Set once the new kinds have been asked for, so the sheet shows only once after the update. */
const ASKED_11_KEY = "health:asked11";

const CONNECTED_KEY = "health:connected";
const LAST_SYNC_KEY = "health:lastSync";
/** Opening the app twice in a minute shouldn't hit Health Connect twice. Short, because
 * Samsung Health can pass last night on a while after you wake. */
const MIN_GAP_MS = 3 * 60_000;

export interface HealthState {
  /** Inside the Android app. */
  native: boolean;
  /** Health Connect is installed and usable. null = not checked yet. */
  available: boolean | null;
  connected: boolean;
  syncing: boolean;
  lastSync: string | null;
  last: ImportResult | null;
  /** Kinds of data Health Connect said no to. */
  denied: ReadType[];
  error: string | null;
  /** What the last read found for sleep, so Today can say why last night is missing. */
  sleepSeen: SleepSeen | null;
}

export interface SleepSeen {
  /** Sleep sessions Health Connect handed over in the read window. */
  sessions: number;
  /** When the newest of them ended. */
  latestEnd: string | null;
  /** Health Connect refused or failed the sleep read. */
  error: string | null;
}

let state: HealthState = {
  native: false,
  available: null,
  connected: false,
  syncing: false,
  lastSync: null,
  last: null,
  denied: [],
  error: null,
  sleepSeen: null,
};
const listeners = new Set<() => void>();
const set = (patch: Partial<HealthState>) => {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
};

export function useHealth(): HealthState {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
    () => state,
  );
}

/**
 * Browser tests stand in for Health Connect by setting `window.__lifeHealthFake`
 * (same shape as the plugin) before the app loads. Real phones never have it.
 */
type FakeWindow = Window & { __lifeHealthFake?: HealthApi };

/** True inside the Android app, even before the native bridge has finished loading. */
export function isNativeApp(): boolean {
  if (typeof window === "undefined") return false;
  if ((window as FakeWindow).__lifeHealthFake) return true;
  const cap = (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
  return Boolean(cap?.isNativePlatform?.()) || navigator.userAgent.includes("LifeAndroid");
}

// Boxed on purpose: a Capacitor plugin answers every property, `then` included,
// so resolving a promise with the bare plugin calls a native "then" and stalls.
let api: Promise<{ h: HealthApi }> | null = null;
const health = () => {
  const fake = (window as FakeWindow).__lifeHealthFake;
  return (api ??= fake ? Promise.resolve({ h: fake }) : import("@capgo/capacitor-health").then((m) => ({ h: m.Health })));
};

/** Called once at startup. Reads the saved connection, then imports if it's been a while. */
export async function initHealth(tz: string) {
  if (!isNativeApp()) return;
  const [connected, lastSync] = await Promise.all([db.meta.get(CONNECTED_KEY), db.meta.get(LAST_SYNC_KEY)]);
  set({ native: true, connected: connected?.value === "1", lastSync: lastSync?.value ?? null });
  try {
    const a = await (await health()).h.isAvailable();
    set({ available: a.available, error: a.available ? null : (a.reason ?? null) });
  } catch (e) {
    set({ available: false, error: message(e) });
  }
  if (state.connected) {
    await askForNewKindsOnce();
    await syncHealth(tz);
  }
}

/**
 * After updating to build 11, Health Connect's sheet shows once more, for distance,
 * blood oxygen and body fat. Saying no there is fine: everything else keeps working.
 */
async function askForNewKindsOnce() {
  if (!hasNewKinds() || (await db.meta.get(ASKED_11_KEY))?.value === "1") return;
  await db.meta.put({ key: ASKED_11_KEY, value: "1" });
  try {
    await (await health()).h.requestAuthorization({ read: readList() });
  } catch {
    // Not answered or not supported: the Permissions button in Settings still works.
  }
}

/** Permissions can change in Health Connect's own settings while Life is closed. */
async function recheckPermissions() {
  try {
    const READ = readList();
    const status = await (await health()).h.checkAuthorization({ read: READ });
    set({ denied: READ.filter((t) => !status.readAuthorized.includes(t)) });
  } catch {
    // Older plugin builds may not answer this; keep what we knew.
  }
}

/** Shows Health Connect's own permission sheet, then imports the last 30 days. */
export async function connectHealth(tz: string) {
  set({ error: null });
  try {
    const { h } = await health();
    const READ = readList();
    const status = await h.requestAuthorization({ read: READ });
    if (hasNewKinds()) await db.meta.put({ key: ASKED_11_KEY, value: "1" });
    const granted = READ.filter((t) => status.readAuthorized.includes(t));
    set({ denied: READ.filter((t) => !granted.includes(t)) });
    if (!granted.length) return false;
    await db.meta.put({ key: CONNECTED_KEY, value: "1" });
    set({ connected: true });
    await syncHealth(tz, { force: true });
    return true;
  } catch (e) {
    set({ error: message(e) });
    return false;
  }
}

/** Stops importing. What was already imported stays in the book. */
export async function disconnectHealth() {
  await db.meta.delete(CONNECTED_KEY);
  set({ connected: false, denied: [] });
}

export async function openHealthSettings() {
  try {
    await (await health()).h.openHealthConnectSettings();
  } catch (e) {
    set({ error: message(e) });
  }
}

let running: Promise<void> | null = null;

export function syncHealth(tz: string = DEFAULT_TZ, { force = false } = {}): Promise<void> {
  if (!state.native || !state.connected) return Promise.resolve();
  if (!force && state.lastSync && Date.now() - Date.parse(state.lastSync) < MIN_GAP_MS) return Promise.resolve();
  return (running ??= run(tz).finally(() => (running = null)));
}

async function run(tz: string) {
  set({ syncing: true, error: null });
  try {
    await recheckPermissions();
    const { h } = await health();
    const today = todayIn(tz);
    const from = importFrom(today, state.lastSync ? todayIn(tz, new Date(state.lastSync)) : null);
    // A night that ends on `from` started the evening before.
    const start = zonedTime(addDays(from, -1), "12:00", tz).toISOString();
    const end = new Date().toISOString();
    const startOfFrom = zonedTime(from, "00:00", tz).toISOString();

    // Each kind is read on its own: one you said no to doesn't stop the rest.
    // Run independent Health Connect reads concurrently so foreground wake sync finishes much faster.
    const soft = async <T>(p: Promise<T>, empty: T): Promise<T> => p.catch(() => empty);
    let sleep: HcSleep[] = [];
    let sleepError: string | null = null;
    const sleepTask = h.readSamples({ dataType: "sleep", startDate: start, endDate: end, limit: 1000, ascending: true })
      .then((r) => (sleep = r.samples as HcSleep[]))
      .catch((e) => { sleepError = message(e); });
    const [workouts, dailySteps, hourlySteps, resting, weights, distance, oxygen, bodyFat] = await Promise.all([
      soft(readWorkouts(h, startOfFrom, end), []),
      soft(aggregated(h, "day", startOfFrom, end), []),
      soft(aggregated(h, "hour", startOfFrom, end), []),
      soft(h.readSamples({ dataType: "restingHeartRate", startDate: startOfFrom, endDate: end, limit: 1000 }).then((r) => r.samples as HcValue[]), []),
      soft(h.readSamples({ dataType: "weight", startDate: startOfFrom, endDate: end, limit: 1000 }).then((r) => r.samples as HcValue[]), []),
      hasNewKinds() ? soft(aggregated(h, "day", startOfFrom, end, "distance"), []) : Promise.resolve(undefined),
      hasNewKinds() ? soft(h.readSamples({ dataType: "oxygenSaturation", startDate: start, endDate: end, limit: 2000 }).then((r) => r.samples as HcValue[]), []) : Promise.resolve(undefined),
      hasNewKinds() ? soft(h.readSamples({ dataType: "bodyFat", startDate: startOfFrom, endDate: end, limit: 1000 }).then((r) => r.samples as HcValue[]), []) : Promise.resolve(undefined),
      sleepTask,
    ]);
    const latestEnd = sleep.reduce<string | null>((a, s) => {
      const ms = Date.parse(s.endDate);
      if (!Number.isFinite(ms)) return a;
      return !a || ms > Date.parse(a) ? s.endDate : a;
    }, null);
    const batch: HealthBatch = { sleep, workouts, dailySteps, hourlySteps, resting, weights };
    if (hasNewKinds()) {
      batch.distance = distance;
      batch.oxygen = oxygen;
      batch.bodyFat = bodyFat;
    }

    const last = await applyHealth(batch, { tz, today });
    const now = new Date().toISOString();
    await db.meta.put({ key: LAST_SYNC_KEY, value: now });
    set({ syncing: false, lastSync: now, last, sleepSeen: { sessions: sleep.length, latestEnd, error: sleepError } });
  } catch (e) {
    set({ syncing: false, error: message(e) });
  }
}

async function readWorkouts(h: HealthApi, startDate: string, endDate: string): Promise<HcWorkout[]> {
  const out: HcWorkout[] = [];
  let anchor: string | undefined;
  for (let page = 0; page < 10; page++) {
    const r = await h.queryWorkouts({ startDate, endDate, limit: 200, ascending: true, anchor });
    out.push(...(r.workouts as HcWorkout[]));
    if (!r.anchor) break;
    anchor = r.anchor;
  }
  return out;
}

async function aggregated(h: HealthApi, bucket: "day" | "hour", startDate: string, endDate: string, dataType: "steps" | "distance" = "steps"): Promise<HcValue[]> {
  const r = await h.queryAggregated({ dataType, startDate, endDate, bucket, aggregation: "sum" });
  return r.samples.map((s) => ({ value: s.value, startDate: s.startDate, endDate: s.endDate }));
}

function message(e: unknown) {
  return e instanceof Error ? e.message : String(e);
}

/** The current state outside React (tests, one-off checks). */
export const peekHealth = (): HealthState => state;
