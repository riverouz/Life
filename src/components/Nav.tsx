"use client";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useRef } from "react";
import { afterStep, goBack, layerCount, onLayers, setHome, shellBack } from "@/lib/back";
import { openGame, peekGame, peekOver, show } from "@/lib/duo/overlay";
import { openLog, peekLog } from "@/lib/log";
import { readPlace, savePlace, type Place } from "@/lib/place";
import { wayTo } from "@/lib/tabs";
import { setSegment } from "./Segments";

type BackPlugin = { set(o: { on: boolean }): Promise<void> };
const backPlugin = () => (window as unknown as { Capacitor?: { Plugins?: { LifeBack?: BackPlugin } } }).Capacitor?.Plugins?.LifeBack;

const TABS = ["/play", "/me"]; // chat keeps to its newest message by itself, home starts at its news
const useBefore = typeof window === "undefined" ? useEffect : useLayoutEffect;

/** Moving around: what back does, and coming back to the same screen at the same spot. */
export function Nav() {
  const path = usePathname();
  const router = useRouter();
  const y = useRef<Record<string, number>>({});
  /** Where the next page should stand, set by a step back or a tab. Null means at its top. */
  const next = useRef<Record<string, number> | null>(null);
  const settling = useRef(false);
  const stopSettle = useRef<(() => void) | null>(null);
  const here = useRef(path);

  // ---- back
  useEffect(() => {
    setHome(() => router.push("/"));
    if (shellBack()) (window as unknown as { __lifeBack?: () => boolean }).__lifeBack = goBack;
  }, [router]);
  useEffect(() => {
    if (!shellBack()) return;
    // The shell only asks when there is something to go back to. Otherwise Android's own way out runs.
    let told: boolean | null = null;
    const tell = () => {
      const on = layerCount() > 0 || window.location.pathname !== "/";
      if (on === told) return;
      told = on;
      void backPlugin()?.set({ on }).catch(() => (told = null));
    };
    tell();
    return onLayers(tell);
  }, [path]);

  // ---- the same spot
  useEffect(() => {
    const segs = () => {
      const out: Record<string, string> = {};
      try {
        for (let i = 0; i < sessionStorage.length; i++) {
          const k = sessionStorage.key(i);
          if (k?.startsWith("seg-")) out[k.slice(4)] = sessionStorage.getItem(k) ?? "";
        }
      } catch {}
      return out;
    };
    const save = () => {
      const o = peekOver();
      const l = peekLog();
      const p: Place = { at: Date.now(), path: window.location.pathname, y: y.current, segs: segs(), over: o?.k === "plate" ? { k: "plate", day: o.day, slot: o.slot } : o, game: peekGame(), log: l ? (l.day ?? "today") : null };
      savePlace(p);
    };
    // A fresh start at home, soon after leaving: open what was open. `life-placed` marks one start.
    let first = false;
    let reloaded = false;
    try {
      first = !sessionStorage.getItem("life-placed");
      sessionStorage.setItem("life-placed", "1");
      reloaded = sessionStorage.getItem("life-reloaded") === "1";
      sessionStorage.removeItem("life-reloaded");
    } catch {}
    const was = readPlace();
    const asked = /[?&](go|open|join|demo)=/.test(window.location.search);
    if (was && !asked && (first || reloaded)) {
      y.current = was.y;
      if (first) for (const [k, v] of Object.entries(was.segs)) setSegment(k, v);
      if (was.game && was.path === "/play") openGame(was.game);
      if (was.over) show(was.over);
      if (was.log) openLog(null, was.log === "today" ? null : was.log);
      if (was.path !== window.location.pathname) {
        next.current = was.y;
        if (window.location.pathname === "/") router.push(was.path);
      } else {
        stopSettle.current?.();
        stopSettle.current = settle(was.y[was.path] ?? 0, settling);
      }
    }
    let id: ReturnType<typeof setTimeout> | undefined;
    const onScroll = () => {
      if (settling.current || document.documentElement.style.overflow === "hidden") return;
      y.current = { ...y.current, [window.location.pathname]: Math.round(window.scrollY) };
      clearTimeout(id);
      id = setTimeout(save, 400);
    };
    const onPop = () => window.location.pathname !== here.current && (next.current = { ...y.current });
    // A tab goes back to where it was; the tab you're on goes to its top.
    const onTap = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.("nav.u-dock a");
      const to = a?.getAttribute("href");
      if (to && to !== window.location.pathname && TABS.includes(to)) next.current = { ...y.current };
    };
    // Tapped while the last step back is still on its way: the tap waits for it, and the last one counts.
    let tapped: HTMLAnchorElement | null = null;
    const onEarly = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.<HTMLAnchorElement>('a[href^="/"]');
      if (!a) return;
      const again = () => { const t = tapped; tapped = null; if (t?.isConnected) t.click(); };
      if (!afterStep(again)) return;
      tapped = a;
      e.preventDefault();
      e.stopPropagation();
    };
    const onHide = () => document.visibilityState === "hidden" && save();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("popstate", onPop);
    window.addEventListener("click", onEarly, true);
    document.addEventListener("click", onTap, true);
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", save);
    window.addEventListener("life-save-place", save);
    return () => {
      clearTimeout(id);
      stopSettle.current?.();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("popstate", onPop);
      window.removeEventListener("click", onEarly, true);
      document.removeEventListener("click", onTap, true);
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", save);
      window.removeEventListener("life-save-place", save);
    };
  }, [router]);
  useBefore(() => {
    // Told before the new page is painted, so it comes in from the side its tab is on.
    const way = wayTo(here.current, path);
    if (way) document.documentElement.dataset.way = way;
    if (here.current !== path) window.dispatchEvent(new Event("life-moved"));
    here.current = path;
    const id = setTimeout(() => window.dispatchEvent(new Event("life-save-place")), 700);
    const to = next.current?.[path];
    next.current = null;
    if (to && path !== "/chat") {
      stopSettle.current?.();
      stopSettle.current = settle(to, settling);
    }
    return () => {
      clearTimeout(id);
      stopSettle.current?.();
    };
  }, [path]);
  return null;
}

const SCROLL_KEYS = new Set(["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End", " "]);

/** Scrolls to a spot on a page that is still filling in, until it's there or a finger takes over. */
function settle(to: number, settling: { current: boolean }): () => void {
  if (!to) return () => {};
  settling.current = true;
  const t0 = performance.now();
  let frame = 0;
  const stop = () => {
    settling.current = false;
    cancelAnimationFrame(frame);
    window.removeEventListener("touchstart", stop);
    window.removeEventListener("wheel", stop);
    window.removeEventListener("mousedown", stop);
    window.removeEventListener("keydown", onKey);
  };
  const onKey = (e: KeyboardEvent) => {
    if (SCROLL_KEYS.has(e.key)) stop();
  };
  window.addEventListener("touchstart", stop, { passive: true });
  window.addEventListener("wheel", stop, { passive: true });
  window.addEventListener("mousedown", stop, { passive: true });
  window.addEventListener("keydown", onKey);
  const step = () => {
    if (!settling.current) return;
    window.scrollTo({ top: to, behavior: "instant" });
    const there = Math.abs(window.scrollY - to) < 2;
    if ((there && performance.now() - t0 > 160) || performance.now() - t0 > 1500) return stop();
    frame = requestAnimationFrame(step);
  };
  frame = requestAnimationFrame(step);
  return stop;
}
