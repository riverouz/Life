import { installedAndroid } from "./appUpdate";

/**
 * One way back for the gesture, the phone's back button and the buttons on the screen.
 * Whatever is open closes first, the newest on top. Then a main tab leads home, any other page to the
 * page before it, and only from home does back leave Life.
 *
 * In the Android app (from build 16) the shell asks `goBack()` and nothing here touches the page
 * history. In a browser each open layer adds a history entry instead (`useBackClose` in ui.tsx).
 */
/** An open screen, and the screen it sits in if it has one. */
export type Layer = { within: Layer | null };
type Open = { layer: Layer; close: () => void; busy?: ReturnType<typeof setTimeout> };

let layers: Open[] = [];
const subs = new Set<() => void>();
const tell = () => subs.forEach((f) => f());

const inside = (l: Layer | null, p: Layer): boolean => !!l && (l === p || inside(l.within, p));

/** Puts a layer on top. One that opened together with something inside it goes under that. */
export function addLayer(layer: Layer, close: () => void): () => void {
  const l: Open = { layer, close };
  const at = layers.findIndex((x) => inside(x.layer.within, layer));
  layers = at < 0 ? [...layers, l] : [...layers.slice(0, at), l, ...layers.slice(at)];
  tell();
  return () => {
    clearTimeout(l.busy);
    layers = layers.filter((x) => x !== l);
    tell();
  };
}
export const layerCount = () => layers.length;
export const isTopLayer = (layer: Layer): boolean => layers[layers.length - 1]?.layer === layer;
export function onLayers(f: () => void): () => void {
  subs.add(f);
  return () => void subs.delete(f);
}

/** Closes every open screen: a notification is about to show something else. What sits inside one goes with it. */
export function closeAll(): void {
  for (const l of layers.filter((x) => !x.layer.within).reverse()) l.close();
}

/** The build that asks the page what back should do. */
export const BACK_FROM = 16;
export const shellBack = (): boolean => typeof navigator !== "undefined" && (installedAndroid(navigator.userAgent) ?? 0) >= BACK_FROM;

const TABS = ["/chat", "/play", "/me"];
/** Which earlier page back leads to: its place in `paths`, "home" when home isn't among them, or "leave". */
export function whereBack(paths: readonly string[], at: number): number | "home" | "leave" {
  const here = paths[at];
  if (here === "/") return "leave";
  const want = TABS.includes(here) ? (p: string) => p === "/" : (p: string) => p !== here;
  for (let i = at - 1; i >= 0; i--) if (want(paths[i])) return i;
  return "home";
}

type Nav = { entries(): { url: string | null; key: string }[]; currentEntry: { index: number } | null; traverseTo(key: string): { committed: Promise<unknown>; finished: Promise<unknown> } };
let home: () => void = () => {};
/** How to open home when it isn't among the pages behind this one. */
export const setHome = (f: () => void): void => void (home = f);

let going = 0;
let moving: Promise<unknown> | null = null;
/**
 * Runs `f` once the step back under way has arrived, and says whether there is one. A page opened in the
 * middle of it is lost: the arrival comes in after the tap and puts the older page back.
 */
export function afterStep(f: () => void): boolean {
  if (!moving) return false;
  void moving.then(f);
  return true;
}
/** One step back. False when there's nothing left to go back to, so the phone may leave Life. */
export function goBack(): boolean {
  const top = layers[layers.length - 1];
  if (top) {
    // A second swipe while it is still closing is part of the same step.
    if (top.busy) return true;
    top.busy = setTimeout(() => (top.busy = undefined), 500);
    top.close();
    return true;
  }
  const path = window.location.pathname;
  if (path === "/") return false;
  if (Date.now() - going < 250) return true;
  going = Date.now();
  const nav = (window as unknown as { navigation?: Nav }).navigation;
  const list = nav?.entries?.() ?? [];
  const at = nav?.currentEntry?.index ?? -1;
  if (!nav || at < 0) {
    if (TABS.includes(path) || window.history.length < 2) home();
    else window.history.back();
    return true;
  }
  const to = whereBack(list.map((e) => (e.url ? new URL(e.url).pathname : "")), at);
  if (typeof to === "number") {
    const r = nav.traverseTo(list[to].key);
    // Overtaken by a tap on something else: that tap wins.
    r.committed.catch(() => window.location.pathname === path && home());
    // The page is told of it (`popstate`) up to a tenth of a second after the browser calls it finished, and Next goes by that.
    const told = new Promise((ok) => window.addEventListener("popstate", () => setTimeout(ok, 0), { once: true }));
    const step = Promise.race([told, r.finished.then(() => told, () => {}), new Promise((ok) => setTimeout(ok, 1000))]).then(() => void (moving === step && (moving = null)));
    moving = step;
  } else home();
  return true;
}
