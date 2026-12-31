import { EASE_OUT, feels, holdStill, spring } from "./feel";
import { feltSince, vibrate, type Haptic } from "./haptics";
import { SPRING_SNAPPY } from "./springs";

/**
 * The press, once for the whole app. Whatever can be tapped sinks under the finger and springs back, by about
 * the same few pixels whether it's a small round button or a card as wide as the screen. A quick tap is still
 * seen whole, a finger that starts to scroll sinks nothing, and a button that says nothing itself still ticks.
 *
 * It drives `scale` by itself, so an element's own transform, transition or animation is never in its way.
 * `[data-paper]` elements depress physically into their bottom lip (`translateY(2px) scale(0.985)`).
 * `data-firm` on an element, or around it, keeps it as it is (the characters, a board, things that are dragged).
 */
const TAPS = "button, a[href], summary, [role='button'], label:has(input)";
/** How long a finger rests before a press shows, so a scroll that starts on a card doesn't flash it. */
const WAIT = 45;
/** The least a press is seen for, however quick the tap. */
const SEEN = 90;
const DOWN = 90, UP = 420, SLOP = 10;

/** How far something sinks: about seven pixels at its longest side, never less than can be seen, never a collapse. */
export const depth = (w: number, h: number): number => 1 - Math.min(0.13, Math.max(0.02, 7 / Math.max(w, h, 1)));

/** What a plain press feels like, for a button that has no feeling of its own. */
export function kindOf(el: Element): Haptic {
  const role = el.getAttribute("role");
  if (role === "switch") return el.getAttribute("aria-checked") === "true" ? "off" : "on";
  if (role === "radio" || role === "tab" || role === "checkbox" || el.hasAttribute("aria-pressed")) return "tick";
  return "tap";
}

type Press = { el: HTMLElement; id: number; x: number; y: number; at: number; shown: number; paper?: boolean; timer?: ReturnType<typeof setTimeout>; run?: Animation };
let now: Press | null = null;

const target = (e: Event): HTMLElement | null => {
  const el = (e.target as Element | null)?.closest?.(TAPS);
  // Shapes inside a drawing scale around the wrong point, so a board keeps its own way of showing a touch.
  return el instanceof HTMLElement && !el.matches(":disabled, [aria-disabled='true']") && !el.closest("[data-firm]") ? el : null;
};

function sink(p: Press): void {
  clearTimeout(p.timer);
  if (p.shown || holdStill() || typeof p.el.animate !== "function") return;
  p.shown = performance.now();
  const isPaper = p.el.hasAttribute("data-paper");
  if (isPaper) {
    p.paper = true;
    if (getComputedStyle(p.el).transform !== "none") return;
    p.run = p.el.animate({ transform: ["translateY(0) scale(1)", "translateY(2px) scale(0.985)"] }, { duration: DOWN, easing: EASE_OUT, fill: "forwards" });
    return;
  }
  const { offsetWidth: w, offsetHeight: h } = p.el;
  if (getComputedStyle(p.el).scale !== "none") return;
  p.run = p.el.animate({ scale: ["1", String(depth(w, h))] }, { duration: DOWN, easing: EASE_OUT, fill: "forwards" });
}
function rise(p: Press): void {
  clearTimeout(p.timer);
  const down = p.run;
  if (!down) return;
  p.run = undefined;
  if (typeof p.el.animate !== "function") {
    down.cancel();
    return;
  }
  if (p.paper) {
    const from = getComputedStyle(p.el).transform;
    p.el.animate({ transform: [from === "none" ? "translateY(0) scale(1)" : from, "translateY(0) scale(1)"] }, { duration: 320, easing: SPRING_SNAPPY() });
    down.cancel();
    return;
  }
  const from = getComputedStyle(p.el).scale;
  p.el.animate({ scale: [from === "none" ? "1" : from, "1"] }, { duration: UP, easing: spring() });
  down.cancel();
}

export function watchTouches(): () => void {
  const down = (e: PointerEvent) => {
    if (!e.isPrimary || e.button > 0) return;
    if (now) rise(now);
    const el = target(e);
    now = el && { el, id: e.pointerId, x: e.clientX, y: e.clientY, at: performance.now(), shown: 0 };
    if (now) { const p = now; p.timer = setTimeout(() => sink(p), WAIT); }
  };
  const move = (e: PointerEvent) => {
    if (now?.id === e.pointerId && Math.hypot(e.clientX - now.x, e.clientY - now.y) > SLOP) { rise(now); now = null; }
  };
  const up = (e: PointerEvent) => {
    const p = now;
    if (p?.id !== e.pointerId) return;
    now = null;
    sink(p);
    p.timer = setTimeout(() => rise(p), Math.max(0, SEEN - (performance.now() - p.shown)));
  };
  /** The page took the finger to scroll. */
  const gone = (e: PointerEvent) => { if (now?.id === e.pointerId) { rise(now); now = null; } };

  // The first listener a click meets notes the time, the last one adds a tick if nobody between them did.
  // What it is gets read before the click changes it: a switch that was off is being turned on.
  let hit: { at: number; kind: Haptic } | null = null;
  const note = (e: MouseEvent) => { const el = target(e); hit = el && { at: performance.now(), kind: kindOf(el) }; };
  const after = () => { if (hit && !feltSince(hit.at - 100)) vibrate(hit.kind); hit = null; };
  // A slider ticks along.
  let slid = 0;
  const slide = (e: Event) => {
    if (!(e.target instanceof HTMLInputElement) || e.target.type !== "range" || performance.now() - slid < 45) return;
    slid = performance.now();
    vibrate("tick");
  };

  const quietly = { passive: true, capture: true } as const;
  window.addEventListener("pointerdown", down, quietly);
  window.addEventListener("pointermove", move, quietly);
  window.addEventListener("pointerup", up, quietly);
  window.addEventListener("pointercancel", gone, quietly);
  window.addEventListener("click", note, true);
  window.addEventListener("click", after);
  window.addEventListener("input", slide, quietly);
  document.documentElement.toggleAttribute("data-moves", feels("moves"));
  return () => {
    if (now) { clearTimeout(now.timer); rise(now); now = null; }
    window.removeEventListener("pointerdown", down, true);
    window.removeEventListener("pointermove", move, true);
    window.removeEventListener("pointerup", up, true);
    window.removeEventListener("pointercancel", gone, true);
    window.removeEventListener("click", note, true);
    window.removeEventListener("click", after);
    window.removeEventListener("input", slide, true);
  };
}
