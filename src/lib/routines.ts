import { db, type Entry } from "./db";
import { putEntry, removeEntry, restoreEntry } from "./entries";

export const ROUTINE_KIND = "routine";
export const RPE_KIND = "rpe";
export const VITAL_KIND = "vital";
export const NAP_KIND = "nap";
export const EXP_KIND = "exp";

export type Routine = {
  id: string;
  name: string;
  machineIds: string[];
};

export type RpeLevel = "easy" | "solid" | "max";

export function parseRoutines(rows: readonly Entry[]): Routine[] {
  return rows
    .filter((r) => r.kind === ROUTINE_KIND && !r.deleted)
    .map((r) => ({
      id: r.id,
      name: typeof r.data.name === "string" ? r.data.name : "",
      machineIds: Array.isArray(r.data.machineIds) ? r.data.machineIds.filter((x): x is string => typeof x === "string") : [],
    }))
    .filter((r) => r.name.trim().length > 0);
}

export async function listRoutines(): Promise<Routine[]> {
  const rows = await db.entries.where("kind").equals(ROUTINE_KIND).toArray();
  return parseRoutines(rows);
}

export async function saveRoutine(name: string, machineIds: string[], id?: string): Promise<Routine> {
  const clean = name.trim().slice(0, 40);
  const ids = [...new Set(machineIds.filter(Boolean))];
  const saved = await putEntry({ id, kind: ROUTINE_KIND, day: null, data: { name: clean, machineIds: ids } });
  return { id: saved.id, name: clean, machineIds: ids };
}

export async function deleteRoutine(id: string): Promise<void> {
  await removeEntry(id);
}

export async function restoreRoutine(id: string): Promise<void> {
  await restoreEntry(id);
}

export async function setSetRpe(setId: string, level: RpeLevel): Promise<void> {
  await putEntry({ id: `rpe-${setId}`, kind: RPE_KIND, day: null, data: { level } });
}
