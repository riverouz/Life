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
  await db.meta.put({ key: "lastBackup", value: new Date().toISOString() });
  return { app: "life", version: 1, exportedAt: new Date().toISOString(), tables };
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
        const key = row?.[keyPath];
        if (typeof key !== "string" || typeof row.updatedAt !== "string" || Number.isNaN(Date.parse(row.updatedAt))) {
          result.invalid++;
          continue;
        }
        const mine = await t.get(key);
        if (mine && Date.parse(mine.updatedAt) >= Date.parse(row.updatedAt)) {
          result.unchanged++;
          continue;
        }
        await t.put({ ...row, dirty: 1 }); // dirty: sync uploads it once it's on
        if (mine) result.updated++;
        else result.added++;
      }
    }
  });

  poke();
  return result;
}

export function backupFileName(day: string) {
  return `life-backup-${day}.json`;
}
