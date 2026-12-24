"use client";
import { useEffect, useRef, type RefObject } from "react";
import { holdStill, spring } from "./feel";
import { vibrate } from "./haptics";

/** How far a finger has to take it before letting go does something, and where it stops giving way. */
export const FAR = 56;
const MOST = 84;
/** What the finger moves and what is seen: easy at first, then harder and harder. */
export const give = (dx: number): number => MOST * (1 - Math.exp(-Math.max(0, dx) / 90));

/**
 * A row that is pushed aside towards the end of the line, and does `go` when it was pushed far enough.
 * `--pull` on it runs from 0 to 1 for whatever shows behind. `taken` says the finger was not tapping.
 */
export function useSwipe(row: RefObject<HTMLElement | null>, go: (() => void) | null, taken: () => void): void {
  const latest = useRef({ go, taken });
  useEffect(() => { latest.current = { go, taken }; });
  const on = !!go;
  useEffect(() => {
    const el = row.current;
    if (!el || !on) return;
    const out = getComputedStyle(el).direction === "rtl" ? -1 : 1;
    let at: { x: number; y: number; on: boolean; past: boolean; seen: number } | null = null;
    const start = (e: TouchEvent) => {
      const t = e.touches[0];
      // The very edge of the screen is the phone's own way back.
      at = e.touches.length === 1 && t.clientX > 22 && t.clientX < innerWidth - 22 && !(e.target as Element).closest("[data-no-swipe]") ? { x: t.clientX, y: t.clientY, on: false, past: false, seen: 0 } : null;
    };
    const move = (e: TouchEvent) => {
      if (!at) return;
      const dx = (e.touches[0].clientX - at.x) * out, dy = Math.abs(e.touches[0].clientY - at.y);
      if (!at.on) {
        if (Math.abs(dx) < 10 && dy < 10) return;
        if (dx < dy * 1.3 || !e.cancelable) return void (at = null);
        at.on = true;
        at.x = e.touches[0].clientX;
        latest.current.taken();
        el.dataset.pulled = "";
      }
      e.preventDefault();
      const x = give((e.touches[0].clientX - at.x) * out), past = x >= FAR;
      if (past !== at.past) { at.past = past; vibrate(past ? "tap" : "tick"); el.toggleAttribute("data-far", past); }
      at.seen = x;
      el.style.translate = `${(x * out).toFixed(1)}px 0`;
      el.style.setProperty("--pull", String(Math.min(1, x / FAR)));
    };
    const end = (e: TouchEvent) => {
      const p = at;
      at = null;
      if (!p?.on) return;
      el.style.translate = "";
      const rest = () => { el.style.removeProperty("--pull"); delete el.dataset.pulled; el.removeAttribute("data-far"); };
      if (holdStill()) rest();
      else el.animate({ translate: [`${p.seen * out}px 0`, "0 0"] }, { duration: 360, easing: spring() }).onfinish = rest;
      if (p.past && e.type === "touchend") latest.current.go?.();
    };
    el.addEventListener("touchstart", start, { passive: true });
    el.addEventListener("touchmove", move, { passive: false });
    el.addEventListener("touchend", end);
    el.addEventListener("touchcancel", end);
    return () => {
      el.removeEventListener("touchstart", start);
      el.removeEventListener("touchmove", move);
      el.removeEventListener("touchend", end);
      el.removeEventListener("touchcancel", end);
    };
  }, [row, on]);
}
