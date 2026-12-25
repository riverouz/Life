import { addDays, daysBetween, todayIn, type Day } from "../dates";
import type { Goal } from "./types";

/**
 * A goal the two reached leaves a stamp in their album. Nothing is stored for it: the day it was reached
 * is on the goal already, so goals from before this have their stamps too.
 */
export type StampLook = "walk" | "cook" | "read" | "train" | "own";
export const lookOfGoal = (g: Pick<Goal, "title">): StampLook => {
  const k = /^goal\.(walk|cook|read|train)$/.exec(g.title);
  return k ? (k[1] as StampLook) : "own";
};

/** Goals of their own share one picture, so each of them gets a colour that stays its own. */
export const toneOfGoal = (g: Pick<Goal, "id">): number => [...g.id].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7) % 3;

export type Stamp = { goal: Goal; day: Day };
/** Every stamp they have, the newest first. */
export function stampsOf(goals: readonly Goal[], tz: string): Stamp[] {
  return goals
    .flatMap((goal) => (goal.done_at && !goal.gone_at ? [{ goal, day: todayIn(tz, new Date(goal.done_at)) }] : []))
    .sort((a, b) => b.goal.done_at!.localeCompare(a.goal.done_at!));
}

/** How many days a goal took, the first and the last one counted. */
export const stampDays = (s: Stamp, tz: string): number => Math.max(1, daysBetween(todayIn(tz, new Date(s.goal.created_at)), s.day) + 1);

/** What marks a stamp as looked at, in the list of things seen. */
export const stampId = (goal: string) => `stamp-${goal}`;
/** The newest stamp this phone hasn't shown yet. After a few days it is no news any more and simply lies in the album. */
export const newStamp = (stamps: readonly Stamp[], seen: readonly string[], today: Day): Stamp | null =>
  stamps.find((s) => s.day >= addDays(today, -3) && !seen.includes(stampId(s.goal.id))) ?? null;

/** The outline of a stamp, `w` by `h`, with half circles bitten out of its edges. */
export function edge(w: number, h: number, bite = 3.4, step = 10): string {
  const nx = Math.round(w / step), ny = Math.round(h / step), sx = w / nx, sy = h / ny;
  let d = "M0 0";
  const run = (n: number, dx: number, dy: number) => {
    for (let i = 0; i < n; i++) {
      const len = Math.abs(dx || dy), a = (len / 2 - bite) / len, b = (2 * bite) / len;
      d += `l${(dx * a).toFixed(2)} ${(dy * a).toFixed(2)}a${bite} ${bite} 0 0 0 ${(dx * b).toFixed(2)} ${(dy * b).toFixed(2)}l${(dx * a).toFixed(2)} ${(dy * a).toFixed(2)}`;
    }
  };
  run(nx, sx, 0); run(ny, 0, sy); run(nx, -sx, 0); run(ny, 0, -sy);
  return `${d}Z`;
}
