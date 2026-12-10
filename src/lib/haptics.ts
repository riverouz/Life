// One vocabulary for the buzz. Android plays it. iPhone ignores it, so each
// name has a visual twin that still lands: tick moves the figure, tap draws
// the check and fills it cedar, confirm is the row already being there, and
// done is one pulse of the day ring. Never a long alarm.

export type Haptic = "tick" | "tap" | "confirm" | "done";

const PATTERNS: Record<Haptic, number | number[]> = {
  tick: 8,
  tap: 12,
  confirm: 16,
  done: [12, 40, 18],
};

export function vibrate(kind: Haptic | number = "tap") {
  const pattern = typeof kind === "number" ? kind : PATTERNS[kind];
  try {
    navigator.vibrate?.(pattern);
  } catch {
    // Vibration can throw when the browser blocks it. The visual twin still runs.
  }
}
