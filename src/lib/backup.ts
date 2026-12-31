import { poke } from "./actions";
import { db } from "./db";

// A backup is one JSON file with every table. Restoring merges row by row and
// keeps whichever copy is newer, so an old backup can't clobber recent taps.

const TABLES = [
  "settings",
  "habits",
  "habitLogs",
  "water",
  "weights",
  "waists",
  "moods",
  "meals",
  "sleep",
  "machines",
  "sets",
  "notes",
  "stands",
  "entries",
] as const;
type TableName = (typeof TABLES)[number];

export interface Backup {
  app: "life";
  version: 1;
  exportedAt: string;
  tables: Partial<Record<TableName, Record<string, unknown>[]>>;
  /** Progress and meal photos, as base64. Older backups have none. */
  photos?: BackupPhoto[];
}

export interface BackupPhoto {
  id: string;
  kind: string;
  day: string;
  tag: string;
  at: string;
  type: string;
  data: string;
}

const MAX_PHOTO_CHARS = 20_000_000; // a sane cap on one photo, far above what shrink() makes

async function toBase64(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

function fromBase64(data: string, type: string): Blob {
  const bin = atob(data);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type });
}

export interface ImportResult {
  added: number;
  updated: number;
  unchanged: number;
  invalid: number;
}

const table = (name: TableName) => db.table(name);

export async function exportBackup(): Promise<Backup> {
  const tables: Backup["tables"] = {};
  for (const name of TABLES) {
    tables[name] = (await table(name).toArray()).map((row) => {
      const copy = { ...row };
      delete copy.dirty; // device-local sync flag, meaningless elsewhere
      return copy;
    });
  }
  const photos: BackupPhoto[] = [];
  for (const p of await db.photos.toArray()) {
    try {
      photos.push({ id: p.id, kind: p.kind, day: p.day, tag: p.tag, at: p.at, type: p.blob.type || "image/jpeg", data: await toBase64(p.blob) });
    } catch {
      // A photo the browser can't read back is skipped, not the whole backup.
    }
  }
  await db.meta.put({ key: "lastBackup", value: new Date().toISOString() });
  return { app: "life", version: 1, exportedAt: new Date().toISOString(), tables, photos };
}

export async function lastBackupAt(): Promise<string | null> {
  return (await db.meta.get("lastBackup"))?.value ?? null;
}

export class BackupError extends Error {}

export async function importBackup(data: unknown): Promise<ImportResult> {
  const b = data as Partial<Backup> | null;
  if (!b || b.app !== "life" || typeof b.tables !== "object" || b.tables === null) {
    throw new BackupError("That file isn't a Life backup.");
  }
  const result: ImportResult = { added: 0, updated: 0, unchanged: 0, invalid: 0 };

  await db.transaction("rw", TABLES.map(table), async () => {
    for (const name of TABLES) {
      const rows = b.tables![name];
      if (!Array.isArray(rows)) continue;
      const t = table(name);
      const keyPath = t.schema.primKey.keyPath as string;
      for (const row of rows) {
        if (!row || typeof row !== "object") {
          result.invalid++;
          continue;
        }
        const key = row[keyPath];
        if (typeof key !== "string" || typeof row.updatedAt !== "string" || Number.isNaN(Date.parse(row.updatedAt))) {
          result.invalid++;
          continue;
        }
        const mine = await t.get(key);
        const mineMs = mine && typeof mine.updatedAt === "string" ? Date.parse(mine.updatedAt) : Number.NaN;
        if (Number.isFinite(mineMs) && mineMs >= Date.parse(row.updatedAt)) {
          result.unchanged++;
          continue;
        }
        await t.put({ ...row, dirty: 1 }); // dirty: sync uploads it once it's on
        if (mine) result.updated++;
        else result.added++;
      }
    }
  });

  // Photos never change once taken, so one with the same id is already here.
  if (Array.isArray(b.photos)) {
    for (const p of b.photos) {
      const ok =
        p && [p.id, p.kind, p.day, p.tag, p.at, p.type, p.data].every((v) => typeof v === "string") && p.data.length <= MAX_PHOTO_CHARS && p.type.startsWith("image/");
      if (!ok) {
        result.invalid++;
        continue;
      }
      if (await db.photos.get(p.id)) {
        result.unchanged++;
        continue;
      }
      try {
        await db.photos.put({ id: p.id, kind: p.kind, day: p.day, tag: p.tag, at: p.at, blob: fromBase64(p.data, p.type) });
        result.added++;
      } catch {
        result.invalid++;
      }
    }
  }

  poke();
  return result;
}

export function backupFileName(day: string) {
  return `life-backup-${day}.json`;
}

/** Days between backups before Today asks gently. */
export const BACKUP_EVERY = 30;

/**
 * True when it's time to suggest a backup: 30 days since the last one, or since you
 * started if there's never been one. A "later" holds it off for a week. Never when
 * your entries are already copied to an account.
 */
export function backupDue(o: { lastDay: string | null; startDay: string; today: string; snoozedUntil: string | null; synced: boolean }): boolean {
  if (o.synced) return false;
  if (o.snoozedUntil && o.today < o.snoozedUntil) return false;
  const from = o.lastDay ?? o.startDay;
  const fromMs = Date.parse(`${from}T00:00:00Z`);
  const todayMs = Date.parse(`${o.today}T00:00:00Z`);
  if (!Number.isFinite(fromMs) || !Number.isFinite(todayMs)) return false;
  const days = Math.round((todayMs - fromMs) / 86_400_000);
  return days >= BACKUP_EVERY;
}

/** Saves a backup the way phones like: the share sheet (Files, Drive, send to yourself), else a download. */
export async function saveBackupFile(day: string, title: string): Promise<void> {
  const data = await exportBackup();
  const name = backupFileName(day);
  const blob = new Blob([JSON.stringify(data)], { type: "application/json" });
  const f = new File([blob], name, { type: "application/json" });
  if (navigator.canShare?.({ files: [f] })) {
    await navigator.share({ files: [f], title }).catch((e: unknown) => {
      if (e instanceof DOMException && e.name === "AbortError") return;
      throw e;
    });
  } else {
    const url = URL.createObjectURL(blob);
    const a = Object.assign(document.createElement("a"), { href: url, download: name });
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}
