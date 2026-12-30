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

/**
 * Body fat estimate from the tape (the U.S. Navy method, men's version, in cm).
 * Rough (a few points either way) but it moves with real fat loss, which the scale doesn't always show.
 */
export function navyBodyFat(waistCm: number, neckCm: number, heightCm: number): number | null {
  if (!(waistCm > neckCm) || !(neckCm > 0) || !(heightCm > 100)) return null;
  const bf = 495 / (1.0324 - 0.19077 * Math.log10(waistCm - neckCm) + 0.15456 * Math.log10(heightCm)) - 450;
  if (!Number.isFinite(bf) || bf < 3 || bf > 60) return null;
  return Math.round(bf * 10) / 10;
}

/** Chronologically latest measurement entry that has a valid day and at least one numeric spot. */
export function latestMeasureLog(
  logs: readonly { day: string; data: Partial<Record<Measure, number>> }[],
): { day: string; data: Partial<Record<Measure, number>> } | null {
  const valid = logs
    .filter((l) => !!l.day && MEASURES.some((m) => typeof l.data[m] === "number"))
    .sort((a, b) => a.day.localeCompare(b.day));
  return valid.at(-1) ?? null;
}

export const VITAL_DEFAULTS = { bf: 20, rhr: 65, spo2: 98, sys: 120, dia: 80 } as const;
export type VitalKey = keyof typeof VITAL_DEFAULTS;

/** Chronologically latest value logged strictly before `day`, or `fallback` when never measured before. */
export function carryMeasureValue(
  logs: readonly { day?: string | null; data: Record<string, unknown> }[],
  day: string,
  key: Measure,
  fallback: number,
): number {
  const prev = logs
    .filter((l) => !!l.day && l.day < day && typeof l.data[key] === "number" && Number.isFinite(l.data[key] as number))
    .sort((a, b) => a.day!.localeCompare(b.day!));
  return (prev.at(-1)?.data[key] as number | undefined) ?? fallback;
}

/** Chronologically latest vital logged strictly before `day`, or `VITAL_DEFAULTS[key]`. */
export function carryVitalValue(
  logs: readonly { day?: string | null; data: Record<string, unknown> }[],
  day: string,
  key: VitalKey,
): number {
  const prev = logs
    .filter((l) => !!l.day && l.day < day && typeof l.data[key] === "number" && Number.isFinite(l.data[key] as number))
    .sort((a, b) => a.day!.localeCompare(b.day!));
  return (prev.at(-1)?.data[key] as number | undefined) ?? VITAL_DEFAULTS[key];
}
