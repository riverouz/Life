export function buildPulsePattern(tapsMs: readonly number[]): number[] {
  const clean = tapsMs.filter((t) => Number.isFinite(t));
  if (clean.length < 2) return [120];
  const out: number[] = [];
  for (let i = 0; i < clean.length; i++) {
    out.push(90);
    if (i < clean.length - 1) {
      out.push(Math.min(1200, Math.max(80, Math.round(clean[i + 1] - clean[i]))));
    }
  }
  return out;
}

export function sanitizeBeats(raw: unknown): number[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter((x): x is number => typeof x === "number" && Number.isFinite(x) && x >= 40 && x <= 1400).slice(0, 12);
}
