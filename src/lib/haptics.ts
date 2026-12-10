// One vocabulary for the buzz. Inside the Android app it goes through the
// phone's haptic engine (crisp clicks rather than a motor whirr); in a browser
// it falls back to navigator.vibrate. iPhone browsers ignore both, so the press
// and the color change have to carry the tap there.

export type Haptic = "tick" | "tap" | "confirm" | "done" | "warn";

const PATTERNS: Record<Haptic, number | number[]> = {
  tick: 8,
  tap: 12,
  confirm: 20,
  done: [30, 60, 40],
  warn: [20, 40, 20],
};

type NativeHaptics = {
  impact(o: { style: "LIGHT" | "MEDIUM" | "HEAVY" }): Promise<void>;
  notification(o: { type: "SUCCESS" | "WARNING" | "ERROR" }): Promise<void>;
  selectionChanged?(): Promise<void>;
};

function native(): NativeHaptics | null {
  if (typeof window === "undefined") return null;
  const cap = (window as unknown as {
    Capacitor?: { isNativePlatform?: () => boolean; isPluginAvailable?: (n: string) => boolean; Plugins?: Record<string, unknown> };
  }).Capacitor;
  if (!cap?.isNativePlatform?.() || !cap.isPluginAvailable?.("Haptics")) return null;
  return (cap.Plugins?.Haptics as NativeHaptics) ?? null;
}

let quiet = false;
/** Quiet mode: no buzzing at all. */
export function setHapticsQuiet(on: boolean) {
  quiet = on;
}

export function vibrate(kind: Haptic | number = "tap") {
  if (quiet) return;
  const h = typeof kind === "string" ? native() : null;
  if (h) {
    const run =
      kind === "done"
        ? h.notification({ type: "SUCCESS" })
        : kind === "warn"
          ? h.notification({ type: "WARNING" })
          : h.impact({ style: kind === "confirm" ? "MEDIUM" : "LIGHT" });
    run.catch(() => {});
    return;
  }
  const pattern = typeof kind === "number" ? kind : PATTERNS[kind];
  try {
    navigator.vibrate?.(pattern);
  } catch {
    // Vibration can throw when the browser blocks it.
  }
}
