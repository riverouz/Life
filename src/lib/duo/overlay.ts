import { useSyncExternalStore } from "react";
import type { StatId } from "../stats";
import type { GameKind, MealSlot } from "./types";

/** The full-screen moments that open over any tab. One at a time. */
export type Over =
  | { k: "plate"; day: string; slot: MealSlot; file?: Blob }
  | { k: "question"; day: string }
  | { k: "duel" }
  | { k: "goal"; /** One of them: the road there, or its stamp once it was reached. */ id?: string }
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
  | { k: "habits"; /** One habit, or "new" to add one. */ id?: string }
  | { k: "evening"; /** Another evening than this one. */ day?: string }
  | { k: "story"; /** A day of the week to tell, when it isn't the last one. */ day?: string }
  | { k: "month"; /** The first day of the month to tell. */ start?: string }
  | { k: "links" }
  | { k: "table" }
  | { k: "calm"; /** Starts at once, for this many minutes. */ go?: number }
  | { k: "shelf" }
  | { k: "search" }
  | { k: "room" }
  | { k: "jar" }
  | { k: "spinner" }
  | { k: "couch" }
  | { k: "dates" }
  | { k: "stat"; /** Which number about the body or the day. */ id: StatId };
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
