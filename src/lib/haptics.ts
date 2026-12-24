// One vocabulary for what a touch feels like. From build 17 the Android app plays these with the phone's
// own effects (FeelPlugin.java): a click that is over in a few milliseconds. Older builds and browsers
// get the shortest pulses a page can ask for. iPhone browsers have neither, so the press carries it there.
//
// Capacitor's own plugin is only the last resort: its lightest tap runs the motor for 50 ms, which is a buzz.
import { click } from "./clicks";
import { feels } from "./feel";

export type Haptic = "tick" | "tap" | "on" | "off" | "edge" | "confirm" | "done" | "warn";

/** Milliseconds: on, off, on. */
export const PATTERNS: Record<Haptic, number | number[]> = {
  tick: 8, // one notch: a number, a choice, a line crossed
  tap: 12, // a button
  off: 10,
  on: [8, 45, 16], // a switch falls into place
  edge: 18, // it doesn't go any further
  confirm: 22, // something was sent or put down
  done: [14, 70, 14, 70, 28], // something worth having done
  warn: [28, 60, 28],
};
/** A small one never cuts off a bigger one that started a moment ago. */
const WEIGHT: Record<Haptic, number> = { tick: 0, tap: 1, off: 1, on: 2, edge: 2, confirm: 3, warn: 4, done: 5 };
const OVERLAP = 60;

type Plugins = {
  LifeFeel?: { play(o: { kind: Haptic }): Promise<void> };
  Haptics?: { impact(o: { style: "LIGHT" | "MEDIUM" | "HEAVY" }): Promise<void>; notification(o: { type: "SUCCESS" | "WARNING" | "ERROR" }): Promise<void> };
};
function plugin<K extends keyof Plugins>(name: K): Plugins[K] | null {
  if (typeof window === "undefined") return null;
  const cap = (window as unknown as {
    Capacitor?: { isNativePlatform?: () => boolean; isPluginAvailable?: (n: string) => boolean; Plugins?: Plugins };
  }).Capacitor;
  if (!cap?.isNativePlatform?.() || !cap.isPluginAvailable?.(name)) return null;
  return cap.Plugins?.[name] ?? null;
}

let quiet = false;
/** Quiet mode: no buzzing at all. */
export function setHapticsQuiet(on: boolean) {
  quiet = on;
}

let last = { at: -Infinity, weight: 0 };
/** Whether something was felt since `t` (performance.now), so a plain press isn't felt on top of it. */
export const feltSince = (t: number): boolean => last.at >= t;

export function vibrate(kind: Haptic = "tap") {
  const now = typeof performance === "undefined" ? 0 : performance.now();
  if (now - last.at < OVERLAP && WEIGHT[kind] < last.weight) return;
  last = { at: now, weight: WEIGHT[kind] };
  if (quiet) return;
  if (feels("clicks")) click(kind);
  if (feels("buzz")) buzz(kind);
}

function buzz(kind: Haptic) {
  const own = plugin("LifeFeel");
  if (own) return void own.play({ kind }).catch(() => {});
  let went = false;
  try {
    went = typeof navigator !== "undefined" && !!navigator.vibrate?.(PATTERNS[kind]);
  } catch {
    // The browser can refuse it, for one before the first touch.
  }
  if (went) return;
  const h = plugin("Haptics");
  if (!h) return;
  const run = kind === "done" ? h.notification({ type: "SUCCESS" }) : kind === "warn" ? h.notification({ type: "WARNING" }) : h.impact({ style: kind === "confirm" ? "MEDIUM" : "LIGHT" });
  run.catch(() => {});
}
