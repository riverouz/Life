import { daysBetween } from "../dates";
import { ROOM_ITEMS, unlockedItems, type RoomStats } from "./homeRoom";
import type { JarNote } from "./jar";
import type { Thing } from "./types";

export type OurDateItem = { id: string; title: string; day: string; icon?: string };

/** Merges synced `duo_things` love-jar rows with local fallback notes, deduped by id, newest first. */
export function jarNotesFromThings(things: readonly Thing[], fallback: readonly JarNote[]): JarNote[] {
  const byId = new Map<string, JarNote>();
  for (const f of fallback) byId.set(f.id, f);
  for (const t of things) {
    if (t.list !== "jar" || !t.title.trim()) continue;
    byId.set(t.id, {
      id: t.id,
      body: t.title.trim(),
      by: t.note?.trim() || t.kind?.trim() || "",
      at: t.at,
    });
  }
  return [...byId.values()].sort((a, b) => b.at.localeCompare(a.at));
}

/** Merges synced `duo_things` milestone date rows with local fallback items, deduped by id, sorted by day. */
export function datesFromThings(things: readonly Thing[], fallback: readonly OurDateItem[]): OurDateItem[] {
  const byId = new Map<string, OurDateItem>();
  for (const f of fallback) byId.set(f.id, { ...f, icon: f.icon || "❤️" });
  for (const t of things) {
    if (t.list !== "dates" || !t.title.trim() || !t.day) continue;
    byId.set(t.id, {
      id: t.id,
      title: t.title.trim(),
      day: t.day,
      icon: t.kind || "❤️",
    });
  }
  return [...byId.values()].sort((a, b) => a.day.localeCompare(b.day) || a.title.localeCompare(b.title));
}

/** Reads the synced weekly game stake for `week` (or the latest stake), falling back to local text. */
export function stakeFromThings(things: readonly Thing[], week: string, fallback: string): string {
  const stakes = things.filter((t) => t.list === "stakes" && t.title.trim());
  const exact = stakes.find((t) => t.kind === week || t.id === `stake-${week}`);
  if (exact) return exact.title.trim();
  const latest = stakes.sort((a, b) => b.at.localeCompare(a.at))[0];
  return latest ? latest.title.trim() : fallback;
}

/**
 * Pure deterministic rotation target so slice `idx` of `total` always lands directly under
 * the top pointer regardless of previous cumulative angle.
 */
export function nextSpinAngle(prevDeg: number, idx: number, total: number, turns = 4): number {
  if (total <= 0) return prevDeg;
  const safeIdx = ((idx % total) + total) % total;
  const slice = 360 / total;
  const base = Math.ceil(prevDeg / 360) * 360;
  return base + turns * 360 + (360 - (safeIdx * slice + slice / 2));
}

/** Builds a clean Love Jar note clamped to 240 characters from chat or manual input. */
export function buildJarNote(
  body: string,
  by: string,
  nowIso: string = new Date().toISOString(),
  id: string = crypto.randomUUID(),
): JarNote {
  return {
    id,
    body: body.replace(/\s+/g, " ").trim().slice(0, 240),
    by: by.trim().slice(0, 40),
    at: nowIso,
  };
}

/** Resolves weekly stake priority: synced duo_things -> local fallback -> default prize. */
export function resolveWeeklyStake(
  things: readonly Thing[],
  week: string,
  localFallback: string,
  defaultPrize: string,
): string {
  return stakeFromThings(things, week, localFallback.trim()) || defaultPrize;
}

export type WorldSummary = {
  roomUnlocked: number;
  roomTotal: number;
  jarCount: number;
  nextDate: { title: string; icon: string; daysLeft: number } | null;
};

/** Computes live badges and next countdown for the Our World studio tiles on Home. */
export function worldSummary(input: {
  things: readonly Thing[];
  paired: boolean;
  localJar: readonly JarNote[];
  localDates: readonly OurDateItem[];
  roomStats: RoomStats;
  today: string;
}): WorldSummary {
  const { things, paired, localJar, localDates, roomStats, today } = input;
  const jarCount = (paired ? jarNotesFromThings(things, localJar) : localJar).length;
  const dates = paired ? datesFromThings(things, localDates) : localDates;
  const next = dates
    .map((d) => ({ title: d.title, icon: d.icon || "❤️", daysLeft: daysBetween(today, d.day) }))
    .filter((d) => d.daysLeft >= 0)
    .sort((a, b) => a.daysLeft - b.daysLeft || a.title.localeCompare(b.title))[0] ?? null;
  return {
    roomUnlocked: unlockedItems(roomStats).length,
    roomTotal: ROOM_ITEMS.length,
    jarCount,
    nextDate: next,
  };
}

export const LOVE_JAR_STORAGE_KEY = "life.love.jar";
export const WEEKLY_STAKE_STORAGE_KEY = "life.stake";
export const LEGACY_WEEKLY_STAKE_KEY = "life.arcade.stake";

/** Reads the local custom weekly game stake (preferring current key with legacy fallback). */
export function readLocalWeeklyStake(): string {
  try {
    return (localStorage.getItem(WEEKLY_STAKE_STORAGE_KEY) || localStorage.getItem(LEGACY_WEEKLY_STAKE_KEY) || "").trim();
  } catch {
    return "";
  }
}

/** Prepends a Love Jar note if its id and whitespace-normalized body are not already stored. */
export function prependJarNote(existing: readonly JarNote[], note: JarNote): JarNote[] {
  const norm = (s: string) => s.replace(/\s+/g, " ").trim();
  const target = norm(note.body);
  if (!target) return [...existing];
  if (existing.some((x) => x.id === note.id || norm(x.body) === target)) return [...existing];
  return [note, ...existing];
}

