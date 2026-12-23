import { useSyncExternalStore } from "react";
import type { Day } from "./dates";

/**
 * The one place where things are entered. Every number, reminder, widget and shortcut opens this
 * screen at its own item, so nothing has a second form somewhere else.
 */
export type LogAt = "food" | "water" | "drinks" | "mood" | "sleep" | "weight" | "habits" | "waist" | "stand" | "energy" | "journal" | "workout" | "measures" | "craving" | "feast" | "photos";
export type LogOpen = { at: LogAt | null; day: Day | null; n: number };

let open: LogOpen | null = null;
let n = 0;
const subs = new Set<() => void>();
const tell = () => subs.forEach((f) => f());

/** Opens the log, on an item and a day if they're given. */
export function openLog(at: LogAt | null = null, day: Day | null = null): void {
  open = { at, day, n: ++n };
  tell();
}
export function closeLog(): void {
  if (!open) return;
  open = null;
  tell();
}
export const peekLog = (): LogOpen | null => open;
export const useLog = (): LogOpen | null =>
  useSyncExternalStore((f) => (subs.add(f), () => void subs.delete(f)), () => open, () => null);

/** Names used by the widget, the reminders and older links. */
const FROM_LINK: Record<string, LogAt | null> = { weight: "weight", mood: "mood", sleep: "sleep", meals: "food", note: "journal", water: "water", checkin: null, log: null };
export function logFromLink(q: string): { at: LogAt | null } | null {
  return Object.hasOwn(FROM_LINK, q) ? { at: FROM_LINK[q] } : null;
}

const round = (x: number, by: number) => Math.round(Math.round(x / by) * by * 100) / 100;
/** One press of plus or minus: lands on the step's own grid and stays within its limits. */
export function step(from: number, by: number, dir: 1 | -1, min: number, max: number): number {
  const next = round(from + dir * by, by);
  return Math.min(max, Math.max(min, next));
}

/** 7.25 as 7:15. */
export const clock = (h: number): string => {
  const m = Math.round(h * 60);
  return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")}`;
};
