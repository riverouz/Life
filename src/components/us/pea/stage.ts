import { onPeasMove, peasMove } from "@/lib/peas";
import type { P2 } from "./draw";

/**
 * One clock for every character on the page. Only what is on screen moves: full speed while
 * something happens, half speed at rest, slower once the phone is left alone, and nothing at
 * all in the background or when they are switched off in Settings (the still drawing stays then).
 * The phone's own "remove animations" is not asked: it stops the screens around them, not them.
 */
export interface Show {
  /** The part of the picture the canvas shows: left, top, width, height. */
  box: readonly [number, number, number, number];
  step(dt: number, idle: number): void;
  draw(g: CanvasRenderingContext2D): void;
  attend(at: P2, secs: number): void;
  tapped?(at: P2): void;
  readonly busy: boolean;
  /** Up to this width in pixels it is one of many on a page and takes it easy. */
  readonly small?: number;
}
type Slot = { canvas: HTMLCanvasElement; g: CanvasRenderingContext2D; show: Show; on: boolean; rect: DOMRect; cw: number; ch: number; at: number; shown: boolean };

const slots = new Map<HTMLCanvasElement, Slot>();
const NOWHERE = { left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0, x: 0, y: 0 } as DOMRect;
let raf = 0, nap: ReturnType<typeof setTimeout> | undefined, last = 0, lastTouch = 0, rolled = -1e4, slow = 0, sharp = 3, moved = true, ready = false, quick = false;
let seen: IntersectionObserver | null = null, sized: ResizeObserver | null = null;
export const isStill = () => !peasMove();

export function warm(): void {
  if (ready || typeof window === "undefined") return;
  ready = true;
  lastTouch = performance.now();
  const touch = (e: PointerEvent) => {
    lastTouch = performance.now();
    if (isStill() || !slots.size || (e.type === "pointermove" && lastTouch - rolled < 160)) return;
    const down = e.type === "pointerdown";
    look(e.clientX, e.clientY, down ? 1.5 : 0.9);
    if (down) slots.forEach((s) => { const r = s.rect; if (s.on && s.show.tapped && e.clientX > r.left && e.clientX < r.right && e.clientY > r.top && e.clientY < r.bottom) s.show.tapped(toPic(s, e.clientX, e.clientY)); });
    wake();
  };
  window.addEventListener("pointerdown", touch, { passive: true });
  window.addEventListener("pointermove", touch, { passive: true });
  window.addEventListener("scroll", () => { lastTouch = rolled = performance.now(); moved = true; }, { passive: true, capture: true });
  document.addEventListener("visibilitychange", () => { lastTouch = performance.now(); wake(); });
  onPeasMove(() => { slots.forEach((s) => hide(s)); wake(); });
}
const hide = (s: Slot) => { s.shown = false; delete s.canvas.dataset.drawn; };

function measure() {
  if (!moved) return;
  moved = false;
  slots.forEach((s) => { if (s.on) s.rect = s.canvas.getBoundingClientRect(); });
}
const toPic = (s: Slot, x: number, y: number): P2 => { const [l, t, w, h] = s.show.box; return [l + ((x - s.rect.left) / (s.rect.width || 1)) * w, t + ((y - s.rect.top) / (s.rect.height || 1)) * h]; };
export function point(canvas: HTMLCanvasElement, x: number, y: number): P2 {
  const s = slots.get(canvas);
  if (!s) return [0, 0];
  s.rect = canvas.getBoundingClientRect();
  return toPic(s, x, y);
}
/** Every character on the page looks at this spot on the screen: a finger, a piece that just fell. */
export function look(x: number, y: number, secs = 1.4): void {
  moved = true;
  measure();
  slots.forEach((s) => { if (s.on) s.show.attend(toPic(s, x, y), secs); });
}
export function lookAt(el: Element | null | undefined, secs = 1.4): void {
  if (!el || isStill()) return;
  const r = el.getBoundingClientRect();
  look(r.left + r.width / 2, r.top + r.height / 2, secs);
}

export function mount(canvas: HTMLCanvasElement, show: Show): () => void {
  warm();
  const g = canvas.getContext("2d");
  if (!g) return () => {};
  // Its size and place come from the two watchers below, which report once by themselves. Asking the page here
  // would lay it out again for every character on it, a fifth of the time Home takes to open.
  slots.set(canvas, { canvas, g, show, on: false, rect: NOWHERE, cw: 0, ch: 0, at: 0, shown: false });
  seen ??= new IntersectionObserver((list) => {
    for (const e of list) { const s = slots.get(e.target as HTMLCanvasElement); if (s) { s.on = e.isIntersecting; s.rect = e.boundingClientRect as DOMRect; } }
    wake();
  }, { rootMargin: "40px" });
  sized ??= new ResizeObserver((list) => {
    for (const e of list) { const s = slots.get(e.target as HTMLCanvasElement); if (s) { s.cw = s.canvas.clientWidth; s.ch = s.canvas.clientHeight; } }
    moved = true;
    wake();
  });
  seen.observe(canvas); sized.observe(canvas);
  moved = true;
  wake();
  return () => { slots.delete(canvas); seen?.unobserve(canvas); sized?.unobserve(canvas); delete canvas.dataset.drawn; };
}

export function wake(): void {
  if (raf || !slots.size || isStill()) return;
  clearTimeout(nap);
  nap = undefined;
  raf = requestAnimationFrame(frame);
}
function frame(now: number) {
  raf = 0;
  if (document.visibilityState === "hidden" || isStill()) return;
  const live = [...slots.values()].filter((s) => s.on && s.cw > 0);
  if (!live.length) return;
  // While the page rolls under a finger the rolling comes first: the big scene goes at half speed and the small ones hold their breath until it stops.
  const rolling = now - rolled < 160, idle = (now - lastTouch) / 1000, rest = idle > 60 ? 62 : idle > 25 ? 45 : 31;
  // Each has its own pace. A face in a list or a sticker always feels something, and one of them at full speed used to take everybody along.
  const gapOf = (s: Slot) => { if (rolling) return s.cw > 200 ? 31 : 240; const lively = s.show.busy || idle < 1.2; return s.cw <= (s.show.small ?? 90) ? (lively ? rest : rest * 2) : lively ? 10.5 : rest; };
  let next = Infinity;
  const passed = now - last, was = quick;
  for (const s of live) {
    const gap = gapOf(s), gone = now - s.at;
    if (s.shown && gone < gap - 2) { next = Math.min(next, gap - gone); continue; }
    // A long wait is made up in short steps, so a slow pace is never slow motion.
    for (let left = s.at ? Math.min(0.13, gone / 1000) : 0.016; left > 0.001; left -= 0.034) s.show.step(Math.min(0.034, left), idle);
    s.at = now;
    paint(s);
    next = Math.min(next, gapOf(s));
  }
  quick = next < 20;
  // At rest the phone sleeps between two drawings instead of being asked at every refresh, 120 times a second on his.
  if (quick) raf = requestAnimationFrame(frame);
  else nap = setTimeout(() => { nap = undefined; if (!raf) raf = requestAnimationFrame(frame); }, Math.max(0, next - 14));
  // A phone that can't keep up gets fewer pixels rather than fewer frames.
  if (quick && was && idle < 6) {
    slow = passed > 27 ? slow + 1 : Math.max(0, slow - 0.34);
    if (slow > 24 && sharp > 1.5) { sharp -= 0.5; slow = 0; }
  }
  last = now;
}
/** One picture of it and no more, for where the characters are kept still. */
export function paintOnce(canvas: HTMLCanvasElement, show: Show): void {
  const g = canvas.getContext("2d");
  if (g && canvas.clientWidth) paint({ canvas, g, show, on: true, rect: NOWHERE, cw: canvas.clientWidth, ch: canvas.clientHeight, at: 0, shown: false });
}
function paint(s: Slot) {
  const { g, canvas, show } = s, px = Math.min(window.devicePixelRatio || 1, sharp), w = Math.round(s.cw * px), h = Math.round(s.ch * px);
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  const [l, t, bw, bh] = show.box;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, w, h);
  g.setTransform(w / bw, 0, 0, h / bh, (-l * w) / bw, (-t * h) / bh);
  show.draw(g);
  if (!s.shown) { s.shown = true; canvas.dataset.drawn = ""; }
}
