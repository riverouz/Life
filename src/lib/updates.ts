import { layerCount } from "./back";
import { unsentPhotos } from "./drafts";

/**
 * New versions arrive by themselves. The phone asks for one when Life opens, comes back to the front,
 * finds a signal, and every ten minutes. It downloads in the background, and Life moves to it while
 * it's out of sight, or at a moment nobody is touching it. Drafts and the place on screen are kept
 * (lib/drafts.ts, lib/place.ts), so it looks the same afterwards.
 */
const EVERY = 10 * 60_000;
const IDLE = 20_000;
const LAST = "life-updated-at";

/** Whether now is a moment that takes nothing away from whoever holds the phone. */
export function quietMoment(o: { hidden: boolean; between: boolean; untouched: boolean; layers: number; typing: boolean; idleMs: number; unsent: number }): boolean {
  if (o.unsent > 0) return false;
  if (o.hidden) return true;
  // Between two pages, just opened and not touched yet, or left alone for a while.
  return o.layers === 0 && !o.typing && (o.between || o.untouched || o.idleMs >= IDLE);
}

export function startUpdates(): (() => void) | undefined {
  if (!("serviceWorker" in navigator)) return;
  const sw = navigator.serviceWorker;
  let ready = false;
  let shown = Date.now();
  let touched = shown;
  let reg: ServiceWorkerRegistration | undefined;
  const hadController = !!sw.controller;

  const move = (between = false) => {
    if (!ready) return;
    const el = document.activeElement;
    const typing = el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement;
    if (!quietMoment({ hidden: document.visibilityState === "hidden", layers: layerCount(), typing, between, untouched: touched === shown && Date.now() - shown < 15_000, idleMs: Date.now() - touched, unsent: unsentPhotos.size })) return;
    try {
      // Never twice within a minute, whatever a broken deploy does.
      if (Date.now() - Number(sessionStorage.getItem(LAST) ?? 0) < 60_000) return;
      sessionStorage.setItem(LAST, String(Date.now()));
      window.dispatchEvent(new Event("life-save-place"));
      sessionStorage.setItem("life-reloaded", "1");
    } catch {
      return;
    }
    ready = false;
    window.location.reload();
  };
  const onNew = () => {
    if (!hadController) return; // the first install brings nothing new
    ready = true;
    move();
  };
  // Opened without a signal there's nothing to sign up with yet, so each look tries that first.
  const look = async () => {
    try {
      reg ??= await sw.register("/sw.js", { scope: "/", updateViaCache: "none" });
      await reg.update();
    } catch {
      // No signal. The next look is soon enough.
    }
  };
  const onTouch = () => (touched = Date.now());
  const onVisible = () => {
    if (document.visibilityState === "hidden") return move();
    shown = touched = Date.now();
    void look();
  };
  const onMoved = () => move(true);
  window.addEventListener("life-moved", onMoved);
  sw.addEventListener("controllerchange", onNew);
  document.addEventListener("visibilitychange", onVisible);
  window.addEventListener("online", look);
  window.addEventListener("pointerdown", onTouch, { passive: true });
  window.addEventListener("keydown", onTouch);
  void look();
  // Parts that load on first use are fetched once per version while there's a signal, so they're here without one.
  const warm = window.setTimeout(() => {
    if (!navigator.onLine) return;
    for (const part of [import("./photos"), import("./duo/share"), import("./insights"), import("./meals"), import("@/components/us/games/Lines"), import("@/components/us/games/Know"), import("@/components/us/games/Pics"), import("./duo/games/drawWords")]) part.catch(() => {});
  }, 8000);
  const every = window.setInterval(look, EVERY);
  const watch = window.setInterval(() => move(), 5000);
  return () => {
    window.clearTimeout(warm);
    window.clearInterval(every);
    window.clearInterval(watch);
    window.removeEventListener("life-moved", onMoved);
    sw.removeEventListener("controllerchange", onNew);
    document.removeEventListener("visibilitychange", onVisible);
    window.removeEventListener("online", look);
    window.removeEventListener("pointerdown", onTouch);
    window.removeEventListener("keydown", onTouch);
  };
}
