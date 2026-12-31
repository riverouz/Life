import { EASE_OUT, holdStill, spring } from "./feel";
import { vibrate } from "./haptics";

/** Whether letting go now closes it: pulled far enough, or thrown down. Speed in pixels a millisecond. */
export const lets = (down: number, speed: number, tall: number): boolean => down > 12 && (speed > 0.55 || (speed > -0.2 && down > Math.min(150, tall * 0.32)));

/**
 * A panel at the bottom comes down with the finger and is thrown away, or springs back. A finger inside something
 * that is scrolled down, that slides or that is drawn on belongs to that. Returns how to let go of the panel.
 */
export function pullAway(panel: HTMLElement, shade: HTMLElement | null, close: () => void): () => void {
  let at: { x: number; y: number; t: number; down: number; speed: number; past: boolean; on: boolean } | null = null;
  let run: Animation | undefined;
  const put = (y: number) => { panel.style.translate = y ? `0 ${y.toFixed(1)}px` : ""; };

  const start = (e: TouchEvent) => {
    at = null;
    const el = e.target as Element | null;
    if (e.touches.length !== 1 || !el || el.closest("input[type=range], textarea, canvas, [data-no-pull]")) return;
    for (let n: Element | null = el; n; n = n.parentElement) {
      if (n.scrollTop > 0) return;
      if (n === panel.parentElement) break;
    }
    at = { x: e.touches[0].clientX, y: e.touches[0].clientY, t: e.timeStamp, down: 0, speed: 0, past: false, on: false };
  };
  const move = (e: TouchEvent) => {
    if (!at) return;
    const { clientX: x, clientY: y } = e.touches[0];
    if (!at.on) {
      const dx = Math.abs(x - at.x), dy = y - at.y;
      if (dx < 8 && Math.abs(dy) < 8) return;
      if (dy < 0 || dx > dy || !e.cancelable) return void (at = null);
      at.on = true;
      at.y = y;
      run?.cancel();
    }
    e.preventDefault();
    const down = Math.max(0, y - at.y), dt = Math.max(1, e.timeStamp - at.t);
    at.speed = 0.6 * ((down - at.down) / dt) + 0.4 * at.speed;
    at.t = e.timeStamp;
    at.down = down;
    const past = lets(down, 0, panel.offsetHeight);
    if (past !== at.past) { at.past = past; vibrate("tick"); }
    put(down);
  };
  const end = (e: TouchEvent) => {
    const p = at;
    at = null;
    if (!p?.on) return;
    const tall = panel.offsetHeight, go = e.type === "touchend" && lets(p.down, p.speed, tall);
    if (holdStill()) { put(0); return void (go && close()); }
    if (!go) {
      put(0);
      if (typeof panel.animate === "function") {
        run = panel.animate({ translate: [`0 ${p.down}px`, "0 0"] }, { duration: 380, easing: spring() });
      }
      return;
    }
    slideOut(panel, shade, close, p.down, p.speed);
  };
  panel.addEventListener("touchstart", start, { passive: true });
  panel.addEventListener("touchmove", move, { passive: false });
  panel.addEventListener("touchend", end);
  panel.addEventListener("touchcancel", end);
  return () => {
    run?.cancel();
    panel.removeEventListener("touchstart", start);
    panel.removeEventListener("touchmove", move);
    panel.removeEventListener("touchend", end);
    panel.removeEventListener("touchcancel", end);
  };
}

/** Down and out, then `done`. It never hangs on an animation: a phone that skips it still gets its page back. */
export function slideOut(panel: HTMLElement, shade: HTMLElement | null, done: () => void, from = 0, speed = 0): void {
  if (holdStill() || typeof panel.animate !== "function") return done();
  const left = Math.max(1, panel.offsetHeight - from), ms = Math.min(240, Math.max(110, speed > 0.55 ? left / speed : 220));
  let over = false;
  const out = () => { if (!over) { over = true; done(); } };
  panel.style.translate = "0 100%";
  shade?.animate?.({ opacity: [1, 0] }, { duration: ms, easing: "ease-out", fill: "forwards" });
  panel.animate({ translate: [`0 ${from}px`, "0 100%"] }, { duration: ms, easing: speed > 0.55 ? "linear" : EASE_OUT }).onfinish = out;
  setTimeout(out, ms + 120);
}

/** A panel that was simply taken away leaves a picture of itself behind, which slides out in its place. */
export function leaveGhost(shade: HTMLElement): void {
  const panel = shade.firstElementChild as HTMLElement | null;
  if (!panel || !shade.isConnected || document.hidden || holdStill()) return;
  const ghost = shade.cloneNode(true) as HTMLElement, copy = ghost.firstElementChild as HTMLElement;
  // A copied canvas is empty, so what was painted on it goes along.
  const drawn = shade.querySelectorAll("canvas");
  ghost.querySelectorAll("canvas").forEach((c, i) => {
    if (drawn[i]?.width && drawn[i]?.height) {
      try { c.getContext("2d")?.drawImage(drawn[i], 0, 0); } catch {}
    }
  });
  ghost.querySelectorAll("[id]").forEach((el) => el.removeAttribute("id"));
  ghost.inert = true;
  ghost.setAttribute("aria-hidden", "true");
  ghost.style.pointerEvents = "none";
  ghost.style.animation = copy.style.animation = "none";
  copy.removeAttribute("role");
  document.body.append(ghost);
  copy.scrollTop = panel.scrollTop;
  slideOut(copy, ghost, () => ghost.remove());
}
