/** The road two people walk to a goal: one winding line, measured, so a share of the goal is a place on it. */
type P = readonly [number, number];
const BENDS: readonly (readonly [P, P, P, P])[] = [
  [[150, 470], [40, 392], [330, 372], [262, 276]],
  [[262, 276], [210, 202], [104, 196], [192, 100]],
];
const at = ([a, b, c, d]: (typeof BENDS)[number], t: number): P => {
  const u = 1 - t, k = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
  return [k[0] * a[0] + k[1] * b[0] + k[2] * c[0] + k[3] * d[0], k[0] * a[1] + k[1] * b[1] + k[2] * c[1] + k[3] * d[1]];
};
const STEPS = 60;
const DOTS: P[] = BENDS.flatMap((b, i) => Array.from({ length: STEPS + (i ? 0 : 1) }, (_, k) => at(b, (k + (i ? 1 : 0)) / STEPS)));
const FAR = DOTS.reduce<number[]>((out, p, i) => [...out, i ? out[i - 1] + Math.hypot(p[0] - DOTS[i - 1][0], p[1] - DOTS[i - 1][1]) : 0], []);
export const ROAD_LENGTH = FAR[FAR.length - 1];
const draw = (list: readonly P[]) => list.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join("");
export const ROAD = draw(DOTS);

/** Where a share of the way (0 to 1) stands, and the road up to there. */
export function walked(share: number): { x: number; y: number; path: string } {
  const want = Math.max(0, Math.min(1, share)) * ROAD_LENGTH;
  const i = Math.max(1, FAR.findIndex((f) => f >= want - 1e-6));
  const k = (want - FAR[i - 1]) / Math.max(1e-6, FAR[i] - FAR[i - 1]);
  const [a, b] = [DOTS[i - 1], DOTS[i]];
  const p: P = [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
  return { x: p[0], y: p[1], path: draw([...DOTS.slice(0, i), p]) };
}
