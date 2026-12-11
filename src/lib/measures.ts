/** Tape-measure spots, in the order a tailor would ask. Waist has its own log. */
export const MEASURES = ["chest", "shoulders", "hips", "arm", "thigh", "neck"] as const;
export type Measure = (typeof MEASURES)[number];

/** Latest value of one spot and its change since the first time it was measured. */
export function measureChange(
  logs: readonly { day: string; data: Partial<Record<Measure, number>> }[],
  m: Measure,
): { now: number; delta: number } | null {
  const have = logs.filter((l) => typeof l.data[m] === "number").sort((a, b) => a.day.localeCompare(b.day));
  if (!have.length) return null;
  const first = have[0].data[m]!;
  const now = have[have.length - 1].data[m]!;
  return { now, delta: Math.round((now - first) * 10) / 10 };
}
