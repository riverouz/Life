import type { ThemePref } from "./theme";

const KEY = "life-paint";

/** A tiny first-paint hint. Not the book. Dexie still wins as soon as it answers. */
export type Paint = {
  weddingDate: string;
  journeyStart: string;
  language: "en" | "ar";
  theme: ThemePref;
};

function isDay(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
}

let cachedRaw: string | null = null;
let cachedPaint: Paint | null = null;

export function readPaint(): Paint | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw === cachedRaw) return cachedPaint;
    cachedRaw = raw;
    if (!raw) {
      cachedPaint = null;
      return null;
    }
    const parsed = JSON.parse(raw) as Partial<Paint>;
    cachedPaint =
      isDay(parsed.weddingDate) && isDay(parsed.journeyStart)
        ? {
            weddingDate: parsed.weddingDate,
            journeyStart: parsed.journeyStart,
            language: parsed.language === "ar" ? "ar" : "en",
            theme: parsed.theme === "light" || parsed.theme === "dark" ? parsed.theme : "system",
          }
        : null;
    return cachedPaint;
  } catch {
    cachedRaw = null;
    cachedPaint = null;
    return null;
  }
}

export function writePaint(paint: Paint) {
  try {
    const raw = JSON.stringify(paint);
    if (raw === localStorage.getItem(KEY)) return;
    localStorage.setItem(KEY, raw);
  } catch {
    // Private mode can refuse the hint. The book is untouched.
  }
}

function subscribePaint(onStoreChange: () => void) {
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) onStoreChange();
  };
  window.addEventListener("storage", onStorage);
  return () => window.removeEventListener("storage", onStorage);
}

export const paintStore = { subscribe: subscribePaint, read: readPaint };
