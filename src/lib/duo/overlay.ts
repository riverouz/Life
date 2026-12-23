import { useSyncExternalStore } from "react";
import type { MealSlot } from "./types";

/** The full-screen moments that open over any tab. One at a time. */
export type Over =
  | { k: "plate"; day: string; slot: MealSlot; file?: Blob }
  | { k: "question"; day: string }
  | { k: "duel" }
  | { k: "goal" }
  | { k: "share" }
  | { k: "album" }
  | { k: "day"; day: string }
  | { k: "week" };
let over: Over | null = null;
const subs = new Set<() => void>();
export function show(next: Over | null): void {
  over = next;
  subs.forEach((f) => f());
}
export const useOver = (): Over | null =>
  useSyncExternalStore((f) => (subs.add(f), () => void subs.delete(f)), () => over, () => null);
