import type { Reaction } from "./mascot";

/** Ease out: fast start, a long soft landing, like a film counter settling. */
export function easeOut(p: number): number {
  const x = Number.isFinite(p) ? Math.min(1, Math.max(0, p)) : 0;
  return 1 - (1 - x) ** 3;
}

/** The number a counter shows at progress p (0..1), rolling from `from` to `to`. */
export function countAt(to: number, decimals: number, p: number, from = 0): string {
  const safeTo = Number.isFinite(to) ? to : 0;
  const safeFrom = Number.isFinite(from) ? from : 0;
  const safeDec = Number.isFinite(decimals) ? Math.min(10, Math.max(0, Math.floor(decimals))) : 0;
  const v = safeFrom + (safeTo - safeFrom) * easeOut(p);
  return (Number.isFinite(p) && p >= 1 ? safeTo : v).toFixed(safeDec);
}

/** What a log does on screen: a light sweep for one thing, a flare for the whole day, nothing for a pet. */
export function flashFor(kind: Reaction): "sweep" | "flare" | null {
  if (kind === "all") return "flare";
  if (kind === "pet" || kind === "breathe") return null;
  return "sweep";
}

/** The opening titles run once a day, before the wedding, when nothing else is in the way. */
export function shouldRunTitles(o: { left: number; quiet: boolean; reduce: boolean; seenToday: boolean; blocked: boolean }): boolean {
  return Number.isFinite(o.left) && o.left > 0 && !o.quiet && !o.reduce && !o.seenToday && !o.blocked;
}

/** Where the titles start counting down from: a short run that always lands on today's number. */
export function titlesFrom(left: number): number {
  const safe = Number.isFinite(left) ? Math.max(0, left) : 0;
  return safe + Math.min(40, Math.max(6, Math.round(safe * 0.25)));
}

/** Chapter numbers in the corner of each scene: 01, 02 … */
export function chapter(n: number): string {
  return String(Number.isFinite(n) ? Math.max(0, Math.floor(n)) : 0).padStart(2, "0");
}
