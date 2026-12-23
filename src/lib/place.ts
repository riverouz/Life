import type { Over } from "./duo/overlay";
import type { GameKind } from "./duo/types";
import type { Day } from "./dates";

/**
 * Where the person was: the page, how far down it, its tab, and the screen open on top. Android may
 * close Life behind their back and an update reloads it, and both should end where they left off.
 */
export type Place = { at: number; path: string; y: Record<string, number>; segs: Record<string, string>; over: Over | null; game: GameKind | null; log: Day | "today" | null };
const KEY = "life-place";
/** After an hour away, home is the right start again. */
export const FRESH = 60 * 60_000;

export function savePlace(p: Place): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(p));
  } catch {}
}
export function readPlace(now = Date.now()): Place | null {
  try {
    const p = JSON.parse(localStorage.getItem(KEY) ?? "null") as Place | null;
    if (!p || typeof p.path !== "string" || !(now - p.at < FRESH) || now < p.at - 60_000) return null;
    if (!/^\/[a-z]*$/.test(p.path)) return null;
    return { at: p.at, path: p.path, y: p.y ?? {}, segs: p.segs ?? {}, over: p.over ?? null, game: p.game ?? null, log: p.log ?? null };
  } catch {
    return null;
  }
}
