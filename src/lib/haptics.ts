// One vocabulary for the buzz. Android plays it. iPhone ignores it, so the
// press and the color change have to carry the tap there.

export type Haptic = "tick" | "tap" | "confirm" | "done";

const PATTERNS: Record<Haptic, number | number[]> = {
  tick: 8,
  tap: 12,
  confirm: 20,
  done: [200, 100, 200],
};

export function vibrate(kind: Haptic | number = "tap") {
  const pattern = typeof kind === "number" ? kind : PATTERNS[kind];
  try {
    navigator.vibrate?.(pattern);
  } catch {
    // Vibration can throw when the browser blocks it.
  }
}
