import { useCallback, useSyncExternalStore } from "react";

/**
 * Words that aren't sent or saved yet. They stay on this phone until they are, so going back,
 * an update or the phone closing Life never loses them.
 */
const KEY = "life-drafts";
const KEEP = 14 * 86_400_000;
type Kept = Record<string, { v: string; at: number }>;

let all: Kept | null = null;
const subs = new Set<() => void>();
function read(): Kept {
  if (all) return all;
  try {
    const now = Date.now();
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "{}") as unknown;
    all = raw && typeof raw === "object" && !Array.isArray(raw)
      ? Object.fromEntries(
          Object.entries(raw as Kept).filter(
            ([, d]) => typeof d?.v === "string" && typeof d?.at === "number" && Number.isFinite(d.at) && now - d.at < KEEP,
          ),
        )
      : {};
  } catch {
    all = {};
  }
  return all;
}
export const draft = (key: string): string => read()[key]?.v ?? "";
export function setDraft(key: string, v: string): void {
  const next = { ...read() };
  if (v) next[key] = { v, at: Date.now() };
  else if (key in next) delete next[key];
  else return;
  all = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // No room: it still lives until Life closes.
  }
  subs.forEach((f) => f());
}
/** Unpaired or wiped: nothing half-written for the other one stays behind. */
export function clearDrafts(): void {
  all = {};
  unsentPhotos.clear();
  try {
    localStorage.removeItem(KEY);
  } catch {}
  subs.forEach((f) => f());
}

/** Like useState for a text field, but it survives leaving the screen. Empty means nothing is kept. */
export function useDraft(key: string): [string, (v: string) => void] {
  const v = useSyncExternalStore((f) => (subs.add(f), () => void subs.delete(f)), () => draft(key), () => "");
  return [v, useCallback((next: string) => setDraft(key, next), [key])];
}

/** Photos taken and not sent yet. Too big for the text store, so only until Life closes. */
export const unsentPhotos = new Map<string, Blob>();
