import { Painter, type V3 } from "./gl";
import type { View } from "./pose";

/**
 * One clock and one painter for every character on the page. Only what is on screen moves:
 * full speed while something happens, half speed at rest, slower once nobody has touched
 * the phone for a while, and nothing at all in the background.
 */
export interface Show {
  /** The part of the scene the canvas shows, in character units, y up. */
  box: { cx: number; cy: number; w: number; h: number };
  step(dt: number, idle: number): void;
  draw(g: Painter, view: View): void;
  /** Everybody in it looks at this point. */
  attend(at: V3, secs: number): void;
  settle(): void;
  /** Something around it was pressed, at this point of the scene. */
  tapped?(at: V3): void;
  readonly busy: boolean;
}
type Slot = { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D | null; show: Show; on: boolean; rect: DOMRect; cw: number; ch: number; dirty: boolean; late: number; shown: boolean };

const slots = new Map<HTMLCanvasElement, Slot>();
let painter: Painter | null = null;
let broken = false;
const brokenSubs = new Set<() => void>();
export const isFlat = () => broken;
export const onFlat = (f: () => void) => (brokenSubs.add(f), () => void brokenSubs.delete(f));

let raf = 0;
let last = 0;
let sharp = 2.5; // the most pixels per point; goes down on a phone that can't keep up
let slow = 0;
let spent = 0;
let lastTouch = 0;
let seen: IntersectionObserver | null = null;
let sized: ResizeObserver | null = null;
let still = false;
export const isStill = () => still;
export const stats = { frames: 0, ms: 0, sharp: () => sharp, slots };

function fail() {
  broken = true;
  painter = null;
  cancelAnimationFrame(raf);
  raf = 0;
  brokenSubs.forEach((f) => f());
}

/** Starts the painter early, so the first screen with characters doesn't wait for it. */
export function warm(): void {
  if (painter || broken || typeof window === "undefined") return;
  try {
    painter = new Painter();
  } catch {
    return fail();
  }
  const q = window.matchMedia("(prefers-reduced-motion: reduce)");
  still = q.matches;
  q.addEventListener("change", () => { still = q.matches; slots.forEach((s) => (s.dirty = true)); wake(); });
  lastTouch = performance.now();
  const touch = (e: PointerEvent) => {
    lastTouch = performance.now();
    if (!still && slots.size) look(e.clientX, e.clientY, e.type === "pointerdown" ? 1.5 : 0.9);
    if (!still && e.type === "pointerdown") slots.forEach((s) => { const r = s.rect; if (s.on && s.show.tapped && e.clientX > r.left && e.clientX < r.right && e.clientY > r.top && e.clientY < r.bottom) s.show.tapped(toScene(s, e.clientX, e.clientY)); });
    wake();
  };
  window.addEventListener("pointerdown", touch, { passive: true });
  window.addEventListener("pointermove", touch, { passive: true });
  window.addEventListener("scroll", () => { lastTouch = performance.now(); moved = true; }, { passive: true, capture: true });
  document.addEventListener("visibilitychange", () => { lastTouch = performance.now(); wake(); });
  // A new theme is a new light.
  new MutationObserver(() => { slots.forEach((s) => (s.dirty = true)); wake(); }).observe(document.documentElement, { attributeFilter: ["data-theme"] });
}

let moved = true;
/** Fresh places on the page, read at most once a frame and only when something may have moved. */
function measure() {
  if (!moved) return;
  moved = false;
  slots.forEach((s) => { if (s.on) s.rect = s.canvas.getBoundingClientRect(); });
}
const toScene = (s: Slot, x: number, y: number): V3 => [s.show.box.cx + ((x - s.rect.left) / (s.rect.width || 1) - 0.5) * s.show.box.w, s.show.box.cy - ((y - s.rect.top) / (s.rect.height || 1) - 0.5) * s.show.box.h, 0];
export function point(canvas: HTMLCanvasElement, x: number, y: number): V3 {
  const s = slots.get(canvas);
  if (!s) return [0, 0, 0];
  s.rect = canvas.getBoundingClientRect();
  return toScene(s, x, y);
}

/** Every character on the page looks at this spot on the screen: a finger, a piece that just fell. */
export function look(x: number, y: number, secs = 1.4): void {
  moved = true;
  measure();
  slots.forEach((s) => { if (s.on) s.show.attend(toScene(s, x, y), secs); });
}
export function lookAt(el: Element | null | undefined, secs = 1.4): void {
  if (!el || still) return;
  const r = el.getBoundingClientRect();
  look(r.left + r.width / 2, r.top + r.height / 2, secs);
}

export function mount(canvas: HTMLCanvasElement, show: Show): () => void {
  warm();
  const slot: Slot = { canvas, ctx: canvas.getContext("2d"), show, on: false, rect: canvas.getBoundingClientRect(), cw: canvas.clientWidth, ch: canvas.clientHeight, dirty: true, late: 0, shown: false };
  slots.set(canvas, slot);
  seen ??= new IntersectionObserver((list) => {
    for (const e of list) {
      const s = slots.get(e.target as HTMLCanvasElement);
      if (s) { s.on = e.isIntersecting; s.rect = e.boundingClientRect as DOMRect; s.dirty = true; }
    }
    wake();
  }, { rootMargin: "40px" });
  sized ??= new ResizeObserver((list) => {
    for (const e of list) {
      const s = slots.get(e.target as HTMLCanvasElement);
      if (s) { s.cw = s.canvas.clientWidth; s.ch = s.canvas.clientHeight; s.dirty = true; }
    }
    moved = true;
    wake();
  });
  seen.observe(canvas);
  sized.observe(canvas);
  moved = true;
  wake();
  return () => {
    slots.delete(canvas);
    seen?.unobserve(canvas);
    sized?.unobserve(canvas);
  };
}
export function redraw(canvas: HTMLCanvasElement | null): void {
  const s = canvas && slots.get(canvas);
  if (s) { s.dirty = true; wake(); }
}

export function wake(): void {
  if (raf || broken || !slots.size) return;
  last = 0;
  raf = requestAnimationFrame(frame);
}

function frame(now: number) {
  raf = 0;
  if (broken || !painter || document.visibilityState === "hidden") return;
  const live = [...slots.values()].filter((s) => s.on && s.cw > 0);
  if (!live.length) return;
  let ready = false;
  try {
    ready = painter.ready();
  } catch {
    return fail();
  }
  if (!ready || painter.lost) { raf = requestAnimationFrame(frame); return; }
  if (still) return stillFrame(live);

  raf = requestAnimationFrame(frame);
  const idle = (now - lastTouch) / 1000;
  const busy = idle < 1.2 || live.some((s) => s.show.busy);
  const gap = busy ? 10.5 : idle > 60 ? 62 : idle > 25 ? 45 : 31;
  const passed = last ? now - last : 16;
  if (last && passed < gap) return;
  // A phone that can't keep up while busy gets fewer pixels rather than fewer frames.
  if (busy && last && idle < 6) {
    slow = passed > 27 ? slow + 1 : Math.max(0, slow - 0.34);
    if (slow > 24 && sharp > 1.25) { sharp = Math.max(1.25, sharp - 0.5); slow = 0; }
  }
  last = now;
  const t0 = performance.now();
  const dt = Math.min(0.05, passed / 1000);
  measure();
  for (const s of live) s.show.step(dt, idle);
  // The small ones in lists take turns.
  paint(live.filter((s) => s.dirty || busy || s.cw > 90 || (s.late = (s.late + 1) % 2) === 0));
  spent = performance.now() - t0;
  stats.frames++;
  stats.ms += spent;
}

function stillFrame(live: Slot[]) {
  const due = live.filter((s) => s.dirty);
  for (const s of due) s.show.settle();
  paint(due);
}

const night = () => (document.documentElement.dataset.theme === "dark" ? 1 : 0);
function paint(list: Slot[]) {
  const g = painter!;
  const px = Math.min(window.devicePixelRatio || 1, sharp);
  let at = 0;
  while (at < list.length) {
    // Shelves of pictures, as many as fit one sheet.
    const placed: { s: Slot; x: number; y: number; w: number; h: number }[] = [];
    const wide = Math.max(1024, ...list.slice(at).map((s) => Math.ceil(s.cw * px)));
    let [x, y, row] = [0, 0, 0];
    for (; at < list.length; at++) {
      const s = list[at], w = Math.max(1, Math.round(s.cw * px)), h = Math.max(1, Math.round(s.ch * px));
      if (x + w > wide) { x = 0; y += row; row = 0; }
      if (placed.length && y + h > 2048) break;
      placed.push({ s, x, y, w, h });
      x += w; row = Math.max(row, h);
    }
    const tall = Math.ceil((y + row) / 128) * 128, W = Math.ceil(wide / 64) * 64;
    // Grows at once, shrinks only when it's far too big: resizing is the slow part.
    const [cw, ch] = [g.canvas.width, g.canvas.height];
    g.start(cw >= W && cw <= W * 1.5 ? cw : W, ch >= tall && ch <= tall * 2 ? ch : tall);
    const dark = night();
    for (const p of placed) {
      g.area(p.x, p.y, p.w, p.h);
      p.s.show.draw(g, { ...p.s.show.box, cam: 0.1, night: dark });
    }
    const pic = "transferToImageBitmap" in g.canvas ? g.canvas.transferToImageBitmap() : (g.canvas as HTMLCanvasElement);
    for (const { s, x: sx, y: sy, w, h } of placed) {
      if (s.canvas.width !== w || s.canvas.height !== h) { s.canvas.width = w; s.canvas.height = h; }
      if (!s.ctx) continue;
      s.ctx.globalCompositeOperation = "copy";
      s.ctx.drawImage(pic, sx, sy, w, h, 0, 0, w, h);
      s.dirty = false;
      if (!s.shown) { s.shown = true; s.canvas.dataset.on = "1"; }
    }
    if ("close" in pic) pic.close();
  }
}
