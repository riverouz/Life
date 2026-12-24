/**
 * How Life answers a finger, kept on this phone: whether buttons and screens move, whether they buzz,
 * and whether they click. Movement is on for every phone, also one with its animations turned off, like
 * the two characters (lib/peas.ts): what moves here is small, short and only ever answers a touch.
 */
type Name = "moves" | "buzz" | "clicks";
const KEY: Record<Name, string> = { moves: "life-moves", buzz: "life-buzz", clicks: "life-clicks" };
const USUAL: Record<Name, boolean> = { moves: true, buzz: true, clicks: false };
const subs = new Set<() => void>();
const known: Partial<Record<Name, boolean>> = {};

export function feels(name: Name): boolean {
  if (typeof window === "undefined") return USUAL[name];
  if (known[name] === undefined) {
    let kept: string | null = null;
    try { kept = localStorage.getItem(KEY[name]); } catch {}
    known[name] = kept === null ? USUAL[name] : kept === "1";
  }
  return known[name]!;
}
export function setFeel(name: Name, on: boolean): void {
  known[name] = on;
  try { localStorage.setItem(KEY[name], on ? "1" : "0"); } catch {}
  if (name === "moves") document.documentElement.toggleAttribute("data-moves", on);
  subs.forEach((f) => f());
}
export const onFeel = (f: () => void): (() => void) => (subs.add(f), () => void subs.delete(f));

/** Nothing may move: switched off here, or a page with no animations at all. */
export const holdStill = (): boolean => !feels("moves") || typeof Element === "undefined" || typeof Element.prototype.animate !== "function";

const has = (easing: string) => typeof CSS !== "undefined" && !!CSS.supports?.("transition-timing-function", easing);
let springs: string | undefined;
/** The bounce everything comes back with. The same curve as --u-spring in motion.css. */
export const spring = (): string => (springs ??= has("linear(0, 1)")
  ? "linear(0, 0.32 7%, 0.86 17%, 1.1 26%, 1.13 31%, 1.04 45%, 0.985 58%, 1.004 75%, 1)"
  : "cubic-bezier(0.3, 1.6, 0.5, 1)");
export const EASE_OUT = "cubic-bezier(0.2, 0.85, 0.25, 1)";
