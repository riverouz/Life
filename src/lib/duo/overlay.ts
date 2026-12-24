import { useSyncExternalStore } from "react";
import type { GameKind, MealSlot } from "./types";

/** The full-screen moments that open over any tab. One at a time. */
export type Over =
  | { k: "plate"; day: string; slot: MealSlot; file?: Blob }
  | { k: "question"; day: string }
  | { k: "duel" }
  | { k: "goal" }
  | { k: "jobs" }
  | { k: "cake"; job: string }
  | { k: "night" }
  | { k: "morning"; post: string }
  | { k: "share" }
  | { k: "album" }
  | { k: "day"; day: string }
  | { k: "week" }
  | { k: "wear"; /** Whose clothes: mine when left out. */ them?: boolean }
  | { k: "vote"; /** One of them, or the list with a new one. */ id?: string }
  | { k: "letters" }
  | { k: "trip"; list?: "pack" | "trip" }
  | { k: "house" }
  | { k: "theday" }
  | { k: "numbers" }
  | { k: "habits"; /** One habit, or "new" to add one. */ id?: string };
let over: Over | null = null;
const subs = new Set<() => void>();
export function show(next: Over | null): void {
  over = next;
  subs.forEach((f) => f());
}
export const useOver = (): Over | null =>
  useSyncExternalStore((f) => (subs.add(f), () => void subs.delete(f)), () => over, () => null);
export const peekOver = (): Over | null => over;

/** A message to go to as soon as the chat is open. */
let jump: { id: string; created_at: string } | null = null;
export const askJump = (to: { id: string; created_at: string }): void => { jump = to; };
export function takeJump(): typeof jump {
  const to = jump;
  jump = null;
  return to;
}

/** The game open on the Play tab. */
let game: GameKind | null = null;
export function openGame(next: GameKind | null): void {
  game = next;
  subs.forEach((f) => f());
}
export const peekGame = (): GameKind | null => game;
export const useGame = (): GameKind | null =>
  useSyncExternalStore((f) => (subs.add(f), () => void subs.delete(f)), () => game, () => null);
