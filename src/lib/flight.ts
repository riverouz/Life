// Saqr's flight path on History: a gentle climb from the day the journey began
// to the wedding, drawn as a wave in a 340 × 160 box.

export const FLIGHT_W = 340;
export const FLIGHT_H = 160;

/** The point at `p` (0 = start, 1 = wedding) along the path. */
export function flightPoint(p: number): { x: number; y: number } {
  const q = Number.isFinite(p) ? Math.min(1, Math.max(0, p)) : 0;
  return {
    x: 24 + (FLIGHT_W - 48) * q,
    y: 132 - 96 * q + 16 * Math.sin(q * Math.PI * 3),
  };
}

/** SVG path data from `from` to `to`, sampled finely enough to look smooth. */
export function flightPath(from = 0, to = 1, steps = 64): string {
  if (!Number.isFinite(from) || !Number.isFinite(to) || to <= from) return "";
  const count = Number.isFinite(steps) && steps >= 1 ? Math.floor(steps) : 1;
  const pts: string[] = [];
  for (let i = 0; i <= count; i++) {
    const { x, y } = flightPoint(from + ((to - from) * i) / count);
    pts.push(`${i ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`);
  }
  return pts.join("");
}

/** How far along the journey `day` sits, 0–1, given days since the start and the whole span. */
export function flightProgress(sinceStart: number, span: number): number {
  if (!Number.isFinite(sinceStart) || !Number.isFinite(span)) return 0;
  if (span <= 0) return 1;
  return Math.min(1, Math.max(0, sinceStart / span));
}
