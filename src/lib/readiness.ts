/** 100% on-device morning readiness score (0-100) + calm label from local health metrics. */
export type ReadinessInput = {
  sleepHours: number | null;
  sleepGoal: number;
  deepMin?: number | null;
  remMin?: number | null;
  rhrToday?: number | null;
  rhrBaseline?: number | null;
  mood?: number | null;
  energy?: number | null;
};

export type Readiness = {
  score: number;
  level: "push" | "steady" | "recover";
  parts: number;
};

export function readinessOf(x: ReadinessInput): Readiness | null {
  let total = 0;
  let weight = 0;
  let parts = 0;

  if (x.sleepHours != null && x.sleepGoal > 0) {
    const ratio = Math.min(1.1, Math.max(0.3, x.sleepHours / x.sleepGoal));
    total += Math.min(100, ratio * 92) * 0.4;
    weight += 0.4;
    parts++;
  }
  if (x.deepMin != null && x.sleepHours && x.sleepHours > 0) {
    const stagePct = (x.deepMin + (x.remMin ?? 0)) / (x.sleepHours * 60);
    // ~35-45% deep+REM is restorative
    const s = Math.min(100, Math.max(30, (stagePct / 0.4) * 90));
    total += s * 0.18;
    weight += 0.18;
    parts++;
  }
  if (x.rhrToday != null && x.rhrBaseline != null && x.rhrBaseline > 0) {
    // Lower or steady resting HR vs baseline is positive; +5 bpm drops score gently
    const diff = x.rhrToday - x.rhrBaseline;
    const s = Math.min(100, Math.max(25, 88 - diff * 5));
    total += s * 0.22;
    weight += 0.22;
    parts++;
  }
  if (x.mood != null && x.mood >= 1 && x.mood <= 5) {
    total += (x.mood / 5) * 100 * 0.1;
    weight += 0.1;
    parts++;
  }
  if (x.energy != null && x.energy >= 1 && x.energy <= 5) {
    total += (x.energy / 5) * 100 * 0.1;
    weight += 0.1;
    parts++;
  }
  if (!weight) return null;
  const score = Math.round(Math.min(100, Math.max(10, total / weight)));
  const level = score >= 78 ? "push" : score >= 56 ? "steady" : "recover";
  return { score, level, parts };
}
