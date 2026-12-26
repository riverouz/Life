export function buildPulsePattern(tapsMs: readonly number[]): number[] {
  if (tapsMs.length < 2) return [120];
  const out: number[] = [];
  for (let i = 0; i < tapsMs.length; i++) {
    out.push(90);
    if (i < tapsMs.length - 1) {
      out.push(Math.min(1200, Math.max(80, Math.round(tapsMs[i + 1] - tapsMs[i]))));
    }
  }
  return out;
}

export function sanitizeBeats(raw: unknown): number[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter((x): x is number => typeof x === "number" && Number.isFinite(x) && x >= 40 && x <= 1400).slice(0, 12);
}
