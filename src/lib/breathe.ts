// Guided breathing: a pattern is a loop of phases. Given how long you've been going, which phase
// are you in, how far through it, and how big should the circle be?

export type BreathPhaseKind = "in" | "hold" | "out";
export interface BreathStep {
  kind: BreathPhaseKind;
  secs: number;
}
export type BreathPatternId = "calm" | "box" | "sleep";

export const PATTERNS: Record<BreathPatternId, BreathStep[]> = {
  calm: [
    { kind: "in", secs: 4 },
    { kind: "out", secs: 6 },
  ],
  box: [
    { kind: "in", secs: 4 },
    { kind: "hold", secs: 4 },
    { kind: "out", secs: 4 },
    { kind: "hold", secs: 4 },
  ],
  sleep: [
    { kind: "in", secs: 4 },
    { kind: "hold", secs: 7 },
    { kind: "out", secs: 8 },
  ],
};

export const SMALL = 0.55;

export interface BreathState {
  kind: BreathPhaseKind;
  /** Whole seconds left in this phase, counting down. */
  remaining: number;
  /** 0.55 (empty) to 1 (full). */
  scale: number;
  cycles: number;
}

export function breathAt(steps: BreathStep[], elapsed: number): BreathState {
  const cycle = steps.reduce((n, s) => n + s.secs, 0);
  const t = Math.max(0, elapsed);
  const cycles = Math.floor(t / cycle);
  let into = t - cycles * cycle;
  // What size the previous step left the circle at, for a hold.
  let lastScale = SMALL;
  for (const s of steps) {
    if (into < s.secs) {
      const p = into / s.secs;
      const scale = s.kind === "in" ? SMALL + (1 - SMALL) * p : s.kind === "out" ? 1 - (1 - SMALL) * p : lastScale;
      return { kind: s.kind, remaining: Math.ceil(s.secs - into), scale, cycles };
    }
    into -= s.secs;
    lastScale = s.kind === "in" ? 1 : s.kind === "out" ? SMALL : lastScale;
  }
  return { kind: "in", remaining: steps[0].secs, scale: SMALL, cycles };
}
