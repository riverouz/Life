import { holdStill } from "./feel";

type VT = { finished: Promise<unknown> };
type DocWithVT = Document & { startViewTransition?: (cb: () => void) => VT };

/**
 * Progressive-enhancement wrapper around document.startViewTransition().
 * Honors reduced motion / holdStill(), falls back immediately when unsupported,
 * and routes focus cleanly after the transition resolves.
 */
export function withViewTransition(update: () => void, focusEl?: HTMLElement | null): void {
  const focus = () => {
    try {
      focusEl?.focus({ preventScroll: true });
    } catch {}
  };
  if (typeof document === "undefined" || holdStill()) {
    update();
    focus();
    return;
  }
  const reduced = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
  const doc = document as DocWithVT;
  if (reduced || typeof doc.startViewTransition !== "function") {
    update();
    focus();
    return;
  }
  try {
    const vt = doc.startViewTransition(() => {
      update();
    });
    void vt.finished.finally(focus);
  } catch {
    update();
    focus();
  }
}
