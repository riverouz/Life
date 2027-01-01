import { CHECKLIST } from "../checklist";
import type { Job } from "../jobs";
import { seeded } from "./games/types";
import type { Cake } from "./types";

/**
 * A cake for a wedding job. Each of them stacks five layers, once, and the layers slide the same way
 * and at the same pace on both phones. The straighter cake wins and the job goes to the other one.
 */
export const LAYERS = 5;
/** Half the width of each layer, from the bottom up, in the units of the drawing. */
export const HALVES = [104, 86, 69, 53, 38] as const;
/** How far to either side a layer slides. */
export const REACH = 128;
export type Slide = { from: 1 | -1; secs: number };
/** The paces rise, and every seed has the same five, so no cake is easier than another. */
const PACES = [2.7, 2.35, 2.05, 1.8, 1.6];
export function slides(seed: number): Slide[] {
  const r = seeded(seed);
  return PACES.map((secs) => ({ from: r() < 0.5 ? -1 : 1, secs }));
}
/** Where a layer is, `t` seconds after it came in. */
export const slideAt = (s: Slide, t: number): number =>
  !Number.isFinite(t) || !Number.isFinite(s.secs) || s.secs <= 0 ? 0 : s.from * REACH * Math.cos((2 * Math.PI * t) / s.secs);

export type Stack = { x: number; off: number; fell: boolean }[];
/** Where each layer came to rest. One that misses the layer under it slides off, and the next goes where it should have. */
export function stackOf(offs: readonly number[]): Stack {
  let top = 0;
  return offs.map((o, i) => {
    const off = Number.isFinite(o) ? o / 10 : 0;
    const baseHalf = HALVES[Math.min(Math.max(0, i - 1), HALVES.length - 1)];
    const fell = i > 0 && Math.abs(off) > baseHalf;
    const x = top + off;
    if (!fell) top = x;
    return { x, off, fell };
  });
}
/** Straight on top is worth 5000. The same sum is in the database (duo.cake_score), which decides. */
export const layerScore = (off10: number): number => (Number.isFinite(off10) ? Math.max(0, 5000 - 8 * Math.abs(off10)) : 0);
export const cakeScore = (offs: readonly number[]): number => offs.reduce((n, o) => n + layerScore(o), 0);

/** Jobs that can be played for: open, not settled this way before, and not his suit or her dress. */
export function playable(j: Job | undefined, cakes: readonly Cake[]): boolean {
  if (!j || j.done || CHECKLIST.some((c) => c.id === j.id && c.role)) return false;
  return !cakes.some((k) => k.job_id === j.id && k.done_at);
}
export const cakeOf = (cakes: readonly Cake[], job: string): Cake | undefined => cakes.find((k) => k.job_id === job);
