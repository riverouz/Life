// Saqr's flight path on History: a gentle climb from the day the journey began
// to the wedding, drawn as a wave in a 340 × 160 box.

export const FLIGHT_W = 340;
export const FLIGHT_H = 160;

/** The point at `p` (0 = start, 1 = wedding) along the path. */
export function flightPoint(p: number): { x: number; y: number } {
  const q = Math.min(1, Math.max(0, p));
  return {
    x: 24 + (FLIGHT_W - 48) * q,
    y: 132 - 96 * q + 16 * Math.sin(q * Math.PI * 3),
  };
}

/** SVG path data from `from` to `to`, sampled finely enough to look smooth. */
export function flightPath(from = 0, to = 1, steps = 64): string {
  if (to <= from) return "";
  const pts: string[] = [];
  for (let i = 0; i <= steps; i++) {
    const { x, y } = flightPoint(from + ((to - from) * i) / steps);
    pts.push(`${i ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`);
  }
  return pts.join("");
}

/** How far along the journey `day` sits, 0–1, given days since the start and the whole span. */
export function flightProgress(sinceStart: number, span: number): number {
  if (span <= 0) return 1;
  return Math.min(1, Math.max(0, sinceStart / span));
}
