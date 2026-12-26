import type { Day } from "./dates";

/**
 * Quick logs that happen without opening Life: a widget tap or a button on a reminder.
 * They wait in a small queue (the phone's own storage, or a tiny IndexedDB the service
 * worker can write to) and the app applies them the next time it's open.
 */
export type QuickLog =
  | { kind: "water"; day: Day; n: number }
  | { kind: "habit"; day: Day; habitId: string }
  | { kind: "reply"; day: Day; text: string; id?: string };

const DAY = /^\d{4}-\d{2}-\d{2}$/;
/** Only well-formed logs get through, whatever the queue holds. */
export function cleanQuick(raw: unknown): QuickLog[] {
  if (!Array.isArray(raw)) return [];
  const out: QuickLog[] = [];
  for (const r of raw.slice(0, 200)) {
    if (!r || typeof r !== "object") continue;
    const o = r as Record<string, unknown>;
    if (typeof o.day !== "string" || !DAY.test(o.day)) continue;
    if (o.kind === "water") {
      const n = Math.round(Number(o.n ?? 1));
      if (n >= 1 && n <= 20) out.push({ kind: "water", day: o.day, n });
    } else if (o.kind === "habit" && typeof o.habitId === "string" && o.habitId.length > 0 && o.habitId.length <= 80) {
      out.push({ kind: "habit", day: o.day, habitId: o.habitId });
    } else if (o.kind === "reply" && typeof o.text === "string") {
      const text = o.text.trim();
      const id = typeof o.id === "string" && /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(o.id) ? o.id : undefined;
      if (text.length >= 1 && text.length <= 2000) out.push({ kind: "reply", day: o.day, text, ...(id && { id }) });
    }
  }
  return out;
}

/** Water taps on the same day add up; a habit marked twice counts once; replies stay in order. */
export function mergeQuick(logs: readonly QuickLog[]): QuickLog[] {
  const water = new Map<Day, number>();
  const habits = new Map<string, QuickLog>();
  const replies: QuickLog[] = [];
  for (const l of logs) {
    if (l.kind === "water") water.set(l.day, (water.get(l.day) ?? 0) + l.n);
    else if (l.kind === "reply") replies.push(l);
    else habits.set(`${l.habitId}|${l.day}`, l);
  }
  return [...[...water].map(([day, n]) => ({ kind: "water" as const, day, n })), ...habits.values(), ...replies];
}

/** The queue the service worker writes to (reminder buttons in a browser). */
export const SW_QUEUE_DB = "life-quick";
export const SW_QUEUE_STORE = "q";

export function takeSwQueue(): Promise<QuickLog[]> {
  return new Promise((resolve) => {
    if (typeof indexedDB === "undefined") return resolve([]);
    let req: IDBOpenDBRequest;
    try {
      req = indexedDB.open(SW_QUEUE_DB, 1);
    } catch {
      return resolve([]);
    }
    req.onupgradeneeded = () => req.result.createObjectStore(SW_QUEUE_STORE, { autoIncrement: true });
    req.onerror = () => resolve([]);
    req.onsuccess = () => {
      const db = req.result;
      try {
        const tx = db.transaction(SW_QUEUE_STORE, "readwrite");
        const store = tx.objectStore(SW_QUEUE_STORE);
        const all = store.getAll();
        all.onsuccess = () => {
          store.clear();
        };
        tx.oncomplete = () => {
          db.close();
          resolve(cleanQuick(all.result));
        };
        tx.onerror = () => {
          db.close();
          resolve([]);
        };
      } catch {
        db.close();
        resolve([]);
      }
    };
  });
}
