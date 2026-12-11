import type { Reaction } from "./mascot";

/** Ease out: fast start, a long soft landing, like a film counter settling. */
export function easeOut(p: number): number {
  const x = Math.min(1, Math.max(0, p));
  return 1 - (1 - x) ** 3;
}

/** The number a counter shows at progress p (0..1), rolling from `from` to `to`. */
export function countAt(to: number, decimals: number, p: number, from = 0): string {
  const v = from + (to - from) * easeOut(p);
  return (p >= 1 ? to : v).toFixed(decimals);
}

/** What a log does on screen: a light sweep for one thing, a flare for the whole day, nothing for a pet. */
export function flashFor(kind: Reaction): "sweep" | "flare" | null {
  if (kind === "all") return "flare";
  if (kind === "pet" || kind === "breathe") return null;
  return "sweep";
}

/** The opening titles run once a day, before the wedding, when nothing else is in the way. */
export function shouldRunTitles(o: { left: number; quiet: boolean; reduce: boolean; seenToday: boolean; blocked: boolean }): boolean {
  return o.left > 0 && !o.quiet && !o.reduce && !o.seenToday && !o.blocked;
}

/** Where the titles start counting down from: a short run that always lands on today's number. */
export function titlesFrom(left: number): number {
  return left + Math.min(40, Math.max(6, Math.round(left * 0.25)));
}

/** Chapter numbers in the corner of each scene: 01, 02 … */
export function chapter(n: number): string {
  return String(Math.max(0, Math.floor(n))).padStart(2, "0");
}
