import { peasMove } from "./peas";

/**
 * A screen opens out of what was tapped, and goes back into it. The last thing pressed is remembered
 * for a moment; the next full screen that opens starts as that card, at its place and its size, and
 * whichever of the two characters stood on the card walks along into the screen.
 *
 * It's one of the things he asked to see on a phone with its animations turned off, so it follows the
 * characters' own switch in Settings. A quarter of a second, and never in the way of a finger.
 */
export type Box = { x: number; y: number; w: number; h: number };
const OPEN = 300, SHUT = 230, FRESH = 1100;
const EASE = "cubic-bezier(0.22, 0.9, 0.28, 1)";

let from: { el: HTMLElement | null; box?: Box; at: number; used?: HTMLElement } | null = null;
let on = false;
export function watchPresses(): void {
  if (on || typeof window === "undefined") return;
  on = true;
  window.addEventListener("click", (e) => {
    const el = (e.target as Element | null)?.closest?.<HTMLElement>("[data-grow], button, a");
    if (el) from = { el, at: performance.now() };
  }, true);
}
/** For something drawn, like a flower: the screen opens out of the spot itself. */
export const growFrom = (x: number, y: number): void => void (from = { el: null, box: { x: x - 22, y: y - 22, w: 44, h: 44 }, at: performance.now() });
const boxOf = (el: Element): Box => { const r = el.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; };
const seen = (b: Box) => b.w > 8 && b.h > 8 && b.x < innerWidth && b.y < innerHeight && b.x + b.w > 0 && b.y + b.h > 0;
/** The whole card when a part of it was pressed. */
const cardOf = (el: HTMLElement) => el.closest<HTMLElement>("[data-card]") ?? el;
/** The window through which the screen shows: the card at first, everything at the end. */
export const hole = (b: Box, w: number, h: number, r: number): string =>
  `inset(${Math.max(0, b.y).toFixed(1)}px ${Math.max(0, w - b.x - b.w).toFixed(1)}px ${Math.max(0, h - b.y - b.h).toFixed(1)}px ${Math.max(0, b.x).toFixed(1)}px round ${r}px)`;

/** Each character stands at its feet, so a bust on a card and a whole one on a page line up by the body. */
type Frame = { x: number; y: number; k: number };
const frameOf = (bean: Element): Frame => {
  const b = boxOf(bean), bust = bean.classList.contains("bean-bust");
  // The drawing's own frames: 124 wide from -62,-156, and 132 wide from -66,-160.
  const k = b.w / (bust ? 124 : 132);
  return { x: b.x + (bust ? 62 : 66) * k, y: b.y + (bust ? 156 : 160) * k, k };
};
const beansIn = (root: Element) => {
  const out = new Map<string, Element>();
  for (const el of root.querySelectorAll(".bean[data-pea]")) if (!out.has(el.getAttribute("data-pea")!) && seen(boxOf(el))) out.set(el.getAttribute("data-pea")!, el);
  return out;
};
/** Two of them in one picture move together, so it's enough to know where one of them stands in it. */
const inPair = (pair: HTMLElement, role: string): Frame | null => {
  const spot = pair.dataset[role]?.split(" ").map(Number);
  if (!spot) return null;
  const b = boxOf(pair);
  return { x: b.x + spot[0] * b.w, y: b.y + spot[1] * b.h, k: spot[2] * b.w };
};

export type Grown = { close(done: () => void): void; drop(): void };
/** Starts the screen from the card. Null when nothing was just pressed, or the characters are switched off. */
export function grow(screen: HTMLElement): Grown | null {
  const press = from;
  if (!press || (press.used && press.used !== screen) || performance.now() - press.at > FRESH || !peasMove() || typeof screen.animate !== "function") return null;
  if (press.el && screen.contains(press.el)) return null;
  press.used = screen;
  const card = press.el && cardOf(press.el), start = press.box ?? boxOf(card!);
  if (!seen(start)) return null;
  const W = innerWidth, H = innerHeight, r = Math.min(34, start.h / 2, start.w / 2);
  const running: Animation[] = [];
  const play = (el: Element, frames: Keyframe[], o: KeyframeAnimationOptions) => running.push(el.animate(frames, { fill: "backwards", easing: EASE, ...o }));

  // The CSS's own way of opening would run at the same time.
  screen.style.animation = "none";
  const travel = (back: boolean): Set<Element> => {
    const a = card?.isConnected ? beansIn(card) : new Map<string, Element>(), b = beansIn(screen), moved = new Set<Element>();
    const pair = screen.querySelector<HTMLElement>(".duo");
    const goals: [Element, Frame, Frame][] = [];
    for (const [role, src] of a) {
      const el = b.get(role), two = pair && !goals.length ? inPair(pair, role) : null;
      if (el) goals.push([el, frameOf(src), frameOf(el)]);
      else if (pair && two) goals.push([pair, frameOf(src), two]);
    }
    for (const [el, s, d] of goals) {
      const own = boxOf(el), k = s.k / d.k;
      const base = getComputedStyle(el).transform, rest = base === "none" ? "" : ` ${base}`;
      const there = `translate(${(s.x - d.x).toFixed(1)}px, ${(s.y - d.y).toFixed(1)}px) scale(${k.toFixed(3)})${rest}`;
      const origin = `${(d.x - own.x).toFixed(1)}px ${(d.y - own.y).toFixed(1)}px`;
      const frames: Keyframe[] = [{ transform: there, transformOrigin: origin }, { transform: rest || "none", transformOrigin: origin }];
      play(el, back ? frames.reverse() : frames, { duration: back ? SHUT : OPEN + 60, ...(back ? { fill: "both" } : null) });
      moved.add(el);
    }
    return moved;
  };
  /** Everything but the travellers fades; what holds one of them only lets its other parts fade. */
  const fade = (el: Element, keep: Set<Element>, back: boolean, dx: number, dy: number) => {
    if (keep.has(el)) return;
    // What holds a traveller, or has a colour of its own, stands there from the start.
    if ([...keep].some((k) => el.contains(k)) || getComputedStyle(el).backgroundColor !== "rgba(0, 0, 0, 0)") { for (const c of el.children) fade(c, keep, back, dx, dy); return; }
    const off: Keyframe = { opacity: 0, translate: `${dx}px ${dy}px` }, there: Keyframe = { opacity: 1, translate: "0 0" };
    play(el, back ? [there, off] : [off, there], back ? { duration: SHUT * 0.5, fill: "both" } : { duration: OPEN * 0.75, delay: OPEN * 0.22 });
  };
  const inner = screen.firstElementChild ?? screen;
  const lean = (b: Box): [number, number] => [(b.x + b.w / 2 - W / 2) * 0.12, Math.max(-60, Math.min(60, (b.y + b.h / 2 - H / 2) * 0.16))];
  const kept = travel(false);
  for (const c of inner.children) fade(c, kept, false, ...lean(start));
  play(screen, [{ clipPath: hole(start, W, H, r) }, { clipPath: `inset(0px 0px 0px 0px round 0px)` }], { duration: OPEN });

  const stop = () => { running.splice(0).forEach((a) => a.cancel()); };
  let gone = false;
  return {
    close(done) {
      if (gone) return;
      const now = card ? (card.isConnected ? boxOf(card) : null) : start;
      gone = true;
      if (!peasMove()) return done();
      screen.style.pointerEvents = "none";
      stop();
      // Leaving never hangs on an animation: a phone that skips it still gets its page back.
      let left = false;
      const out = () => { if (!left) { left = true; done(); } };
      setTimeout(out, SHUT + 250);
      if (!now || !seen(now)) {
        const a = screen.animate([{ opacity: 1, transform: "none" }, { opacity: 0, transform: "translateY(24px) scale(0.97)" }], { duration: 150, easing: "ease-in", fill: "both" });
        running.push(a);
        a.onfinish = out;
        return;
      }
      const back = travel(true);
      for (const c of inner.children) fade(c, back, true, 0, 0);
      const a = screen.animate([{ clipPath: `inset(0px 0px 0px 0px round 0px)`, opacity: 1 }, { opacity: 1, offset: 0.82 }, { clipPath: hole(now, W, H, r), opacity: 0 }], { duration: SHUT, easing: "cubic-bezier(0.4, 0, 0.2, 1)", fill: "both" });
      running.push(a);
      a.onfinish = out;
    },
    drop: () => { gone = true; stop(); },
  };
}
/** One screen's way in and out. */
export class Way {
  private grown: Grown | null = null;
  open(screen: HTMLElement): void { this.grown = grow(screen); }
  leave(done: () => void): void { if (this.grown) this.grown.close(done); else done(); }
  drop(): void { this.grown?.drop(); this.grown = null; }
}
