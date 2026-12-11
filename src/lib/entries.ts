import { poke } from "./actions";
import type { Day } from "./dates";
import { db, type Entry } from "./db";
import { DEFAULT_PREFS, normalizePrefs, type Prefs } from "./prefs";

// Every write: local first, mark dirty, poke the sync loop (same as the core book).

const now = () => new Date().toISOString();

export function newId(): string {
  return globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export interface EntryInput {
  /** Pass to update; leave out to create. A fixed id makes a one-per-kind record. */
  id?: string;
  kind: string;
  day?: Day | null;
  data: Record<string, unknown>;
}

export async function putEntry(input: EntryInput): Promise<Entry> {
  const entry: Entry = {
    id: input.id ?? newId(),
    kind: input.kind,
    day: input.day ?? null,
    data: input.data,
    deleted: false,
    updatedAt: now(),
    dirty: 1,
  };
  await db.entries.put(entry);
  poke();
  return entry;
}

export async function removeEntry(id: string) {
  const e = await db.entries.get(id);
  if (!e || e.deleted) return;
  await db.entries.put({ ...e, deleted: true, updatedAt: now(), dirty: 1 });
  poke();
}

export async function restoreEntry(id: string) {
  const e = await db.entries.get(id);
  if (!e || !e.deleted) return;
  await db.entries.put({ ...e, deleted: false, updatedAt: now(), dirty: 1 });
  poke();
}

/** Live entries of one kind, newest first (by day, then by when they were made). */
export async function listEntries(kind: string): Promise<Entry[]> {
  const rows = await db.entries.where("kind").equals(kind).toArray();
  return rows.filter((e) => !e.deleted).sort((a, b) => (b.day ?? "").localeCompare(a.day ?? "") || b.updatedAt.localeCompare(a.updatedAt));
}

export async function entriesOn(kind: string, day: Day): Promise<Entry[]> {
  return (await listEntries(kind)).filter((e) => e.day === day);
}

// Preferences: one fixed-id entry. --------------------------------------------

const PREFS_ID = "prefs";

export async function getPrefs(): Promise<Prefs> {
  const e = await db.entries.get(PREFS_ID);
  return e && !e.deleted ? normalizePrefs(e.data) : DEFAULT_PREFS;
}

export async function updatePrefs(patch: Partial<Prefs> | ((p: Prefs) => Partial<Prefs>)) {
  const current = await getPrefs();
  const change = typeof patch === "function" ? patch(current) : patch;
  const next = normalizePrefs({ ...current, ...change });
  await putEntry({ id: PREFS_ID, kind: "prefs", data: next as unknown as Record<string, unknown> });
  return next;
}

/** Remember that a milestone/badge was celebrated. Returns false if it already had been. */
export async function markSeen(id: string): Promise<boolean> {
  const p = await getPrefs();
  if (p.seen.includes(id)) return false;
  await updatePrefs({ seen: [...p.seen, id] });
  return true;
}
