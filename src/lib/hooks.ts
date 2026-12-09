"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { useSyncExternalStore } from "react";
import { db, normalizeHabit, normalizeSettings, type Habit } from "./db";
import { DEFAULT_TZ, todayIn, type Day } from "./dates";

function subscribeClock(cb: () => void) {
  const id = setInterval(cb, 30_000);
  document.addEventListener("visibilitychange", cb);
  return () => {
    clearInterval(id);
    document.removeEventListener("visibilitychange", cb);
  };
}

/** Today in the user's timezone; null during server render. Rolls over at local midnight. */
export function useToday(): Day | null {
  const tz = useLiveQuery(() => db.settings.get("me").then((s) => s?.timezone), []) ?? DEFAULT_TZ;
  return useSyncExternalStore(subscribeClock, () => todayIn(tz), () => null);
}

export function useSettings() {
  return useLiveQuery(async () => {
    const s = await db.settings.get("me");
    return s ? normalizeSettings(s) : undefined;
  }, []);
}

const byOrder = (a: Habit, b: Habit) => a.sortOrder - b.sortOrder;

/** Active habits (and supplements, when switched on), in display order. */
export function useHabits(opts: { includeArchived?: boolean } = {}) {
  return useLiveQuery(async () => {
    const all = (await db.habits.toArray()).map(normalizeHabit);
    const visible = all.filter((h) => opts.includeArchived || !h.archived);
    return {
      habits: visible.filter((h) => h.kind === "habit").sort(byOrder),
      supplements: visible.filter((h) => h.kind === "supplement").sort(byOrder),
    };
  }, [opts.includeArchived]);
}

/** habitId -> set of days it was done. (A few habits × a year ≈ 2k rows: just load them.) */
export function useDoneDays() {
  return useLiveQuery(async () => {
    const map = new Map<string, Set<Day>>();
    await db.habitLogs.each((l) => {
      if (!l.done) return;
      if (!map.has(l.habitId)) map.set(l.habitId, new Set());
      map.get(l.habitId)!.add(l.day);
    });
    return map;
  }, []);
}

export const EMPTY_DAYS: ReadonlySet<Day> = new Set();

export function useWater(day: Day | null) {
  return useLiveQuery(async () => (day ? ((await db.water.get(day)) ?? null) : undefined), [day]);
}

/** All non-deleted weigh-ins, oldest first. */
export function useWeights() {
  return useLiveQuery(async () => (await db.weights.orderBy("day").toArray()).filter((w) => !w.deleted), []);
}
