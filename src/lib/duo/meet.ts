import { useSyncExternalStore } from "react";
import { sendLive } from "./store";

/**
 * Both have Life open: hands and hugs that happen on the two phones at the same moment. Nothing is
 * stored. A hand stays up for a while and waits for the other one; two hands up are a high five.
 * A hug lasts as long as someone holds the button.
 */
export type Meet = {
  /** Until when each hand is up. */
  mine: number; theirs: number;
  /** High fives in a row, and when the last one was. */
  n: number; last: number;
  /** Who is hugging right now. */
  hugMe: number; hugThem: number;
};
export const REST: Meet = { mine: 0, theirs: 0, n: 0, last: 0, hugMe: 0, hugThem: 0 };
export const HAND = 9000, ROW = 7000, HOLD = 2600;
export type Act = "up" | "hand" | "clap" | "hold" | "hug" | "let" | "off";
/** `up`, `hold` and `let` are mine; the rest came from the other phone. Says what to send, and whether hands met. */
export function step(m: Meet, act: Act, now: number): { m: Meet; send?: string; clap?: boolean } {
  const clap = () => ({ ...m, mine: 0, theirs: 0, n: now - m.last < ROW ? m.n + 1 : 1, last: now });
  switch (act) {
    case "up": return m.theirs > now ? { m: clap(), send: "clap", clap: true } : { m: { ...m, mine: now + HAND }, send: "hand" };
    // Both put a hand up in the same second: each phone sees it for itself.
    case "hand": return m.mine > now ? { m: clap(), clap: true } : { m: { ...m, theirs: now + HAND } };
    case "clap": return now - m.last < 700 ? { m } : { m: clap(), clap: true };
    case "hold": return { m: { ...m, hugMe: now + HOLD }, send: "hug" };
    case "hug": return { m: { ...m, hugThem: now + HOLD } };
    case "let": return { m: { ...m, hugMe: 0 }, send: "let" };
    case "off": return { m: { ...m, hugThem: 0 } };
  }
}
export const hugging = (m: Meet, now: number): boolean => m.hugMe > now || m.hugThem > now;

let now: Meet = REST;
let clock: ReturnType<typeof setTimeout> | undefined;
const subs = new Set<() => void>(), claps = new Set<(n: number) => void>();
const tell = () => subs.forEach((f) => f());
/** Hands come down by themselves. */
function settle(): void {
  clearTimeout(clock);
  const t = Date.now(), ends = [now.mine, now.theirs, now.hugMe, now.hugThem].filter((x) => x > t);
  if (!ends.length) return;
  clock = setTimeout(() => {
    const at = Date.now(), keep = (x: number) => (x > at ? x : 0);
    now = { ...now, mine: keep(now.mine), theirs: keep(now.theirs), hugMe: keep(now.hugMe), hugThem: keep(now.hugThem) };
    tell();
    settle();
  }, Math.min(...ends) - t + 20);
}
function act(a: Act): void {
  const got = step(now, a, Date.now());
  if (got.send) sendLive("pea", { kind: got.send });
  now = got.m;
  tell();
  settle();
  if (got.clap) claps.forEach((f) => f(now.n));
}
export const putHandUp = () => act("up");
let holding: ReturnType<typeof setInterval> | undefined;
export function holdHug(): void {
  if (holding) return;
  act("hold");
  holding = setInterval(() => act("hold"), 1100);
}
export function letGo(): void {
  if (!holding) return;
  clearInterval(holding);
  holding = undefined;
  act("let");
}
export const onClap = (f: (n: number) => void): (() => void) => (claps.add(f), () => void claps.delete(f));
/** What the other phone sent. False for what isn't about this. */
export function fromThem(kind: unknown): boolean {
  if (kind === "hand" || kind === "clap" || kind === "hug") act(kind);
  else if (kind === "let") act("off");
  else return false;
  return true;
}
export const useMeet = (): Meet => useSyncExternalStore((f) => (subs.add(f), () => void subs.delete(f)), () => now, () => REST);
