"use client";

import { useLiveQuery } from "dexie-react-hooks";
import type { DayFacts } from "./todo";
import { useSyncExternalStore } from "react";
import { liveQuery } from "dexie";
import { listSets } from "./actions";
import { readImported, watchDays, watchFat } from "./healthImport";
import { DEFAULT_PREFS, normalizePrefs, type Prefs } from "./prefs";
import { db, MEAL_SLOTS, type Entry, type Habit, type MealQuality, type MealSlot, type Settings } from "./db";
import { DEFAULT_TZ, todayIn, type Day } from "./dates";

/**
 * One table read, once for the whole app: every place that asks shares the same answer, the very same object.
 * A page asks for the same few tables a dozen times over; each used to read them again and draw the page again.
 * Like the settings below it never pauses, so a page that opens later has its numbers in its first frame.
 */
type Shared<T> = (() => T | undefined) & { /** Asks already, before anything on the page does. */ warm: () => void };
function shared<T>(ask: () => Promise<T>): Shared<T> {
  let now: T | undefined;
  let sub: { unsubscribe(): void } | null = null;
  const listeners = new Set<() => void>();
  const subscribe = (cb: () => void) => {
    listeners.add(cb);
    sub ??= liveQuery(ask).subscribe({ next: (x) => { now = x; listeners.forEach((l) => l()); }, error: (e) => console.error(e) });
    return () => void listeners.delete(cb);
  };
  const read = () => now, none = () => undefined;
  const useShared: Shared<T> = () => useSyncExternalStore(subscribe, read, none);
  useShared.warm = () => void subscribe(() => {});
  return useShared;
}
/** The same, one for each kind asked for. */
function sharedBy<K extends string, T>(ask: (key: K) => Promise<T>): (key: K) => Shared<T> {
  const all = new Map<K, Shared<T>>();
  return (key) => { let one = all.get(key); if (!one) all.set(key, (one = shared(() => ask(key)))); return one; };
}
const useNothing = () => useSyncExternalStore(() => () => {}, () => undefined, () => undefined);

function subscribeClock(cb: () => void) {
  const id = setInterval(cb, 30_000);
  document.addEventListener("visibilitychange", cb);
  return () => {
    clearInterval(id);
    document.removeEventListener("visibilitychange", cb);
  };
}

// Settings: one app-lifetime subscription instead of one per component. Next keeps
// pages you left alive but hidden (React <Activity>), which pauses their effects;
// with a per-component query, a page coming back would flash stale settings
// (e.g. a card you just switched off) for a frame. This store never pauses.
let settingsNow: Settings | undefined;
let settingsSub: { unsubscribe(): void } | null = null;
const settingsListeners = new Set<() => void>();

function subscribeSettings(cb: () => void) {
  settingsSub ??= liveQuery(() => db.settings.get("me")).subscribe({
    next: (s) => {
      settingsNow = s
        ? {
            ...s,
            showNotes: s.showNotes !== false,
            remindersEnabled: s.remindersEnabled !== false,
            workoutGoalDays: s.workoutGoalDays >= 1 && s.workoutGoalDays <= 7 ? s.workoutGoalDays : 3,
            gymDays: typeof s.gymDays === "string" ? [...new Set(s.gymDays)].filter((d) => d >= "0" && d <= "6").sort().join("") : "",
            showWaist: s.showWaist !== false,
            standEveryMin: s.standEveryMin === 45 || s.standEveryMin === 60 || s.standEveryMin === 90 ? s.standEveryMin : 0,
            awayFrom: s.awayFrom || null,
            awayUntil: s.awayUntil || null,
            showStands: s.showStands !== false,
            standGoal: s.standGoal >= 1 && s.standGoal <= 30 ? s.standGoal : 8,
            language: s.language === "ar" ? "ar" : "en",
          }
        : s;
      settingsListeners.forEach((l) => l());
    },
  });
  settingsListeners.add(cb);
  return () => settingsListeners.delete(cb);
}

export function useSettings(): Settings | undefined {
  return useSyncExternalStore(subscribeSettings, () => settingsNow, () => undefined);
}

/** Today in the user's timezone; null during server render. Rolls over at local midnight. */
export function useToday(): Day | null {
  const tz = useSettings()?.timezone ?? DEFAULT_TZ;
  return useSyncExternalStore(subscribeClock, () => todayIn(tz), () => null);
}

const byOrder = (a: Habit, b: Habit) => a.sortOrder - b.sortOrder;

/** Active habits (and supplements, when switched on), in display order. */
const habitLists = (archivedToo: boolean) => async () => {
  const visible = (await db.habits.toArray()).filter((h) => archivedToo || !h.archived);
  return {
    habits: visible.filter((h) => h.kind === "habit").sort(byOrder),
    supplements: visible.filter((h) => h.kind === "supplement").sort(byOrder),
  };
};
export const useHabits = shared(habitLists(false));
/** Resting ones too, for the page where they are set. */
export const useEveryHabit = shared(habitLists(true));

/** habitId -> set of days it was done. (A few habits × a year ≈ 2k rows: just load them.) */
export const useDoneDays = shared(async () => {
  const map = new Map<string, Set<Day>>();
  // All rows in one go: `each` asks the store for every row by itself, two seconds of a slow phone's opening.
  for (const l of await db.habitLogs.toArray()) {
    if (!l.done) continue;
    if (!map.has(l.habitId)) map.set(l.habitId, new Set());
    map.get(l.habitId)!.add(l.day);
  }
  return map;
});

export const EMPTY_DAYS: ReadonlySet<Day> = new Set();

export function useStand(day: Day | null) {
  return useLiveQuery(() => (day ? db.stands.get(day) : undefined), [day]);
}

export function useWater(day: Day | null) {
  return useLiveQuery(async () => (day ? ((await db.water.get(day)) ?? null) : undefined), [day]);
}

/** All non-deleted weigh-ins, oldest first. */
export const useWaists = shared(async () => (await db.waists.orderBy("day").toArray()).filter((w) => !w.deleted));

export const useWeights = shared(async () => (await db.weights.orderBy("day").toArray()).filter((w) => !w.deleted));

/** How often a hand noted standing up, every day of it. */
export const useAllStands = shared(() => db.stands.toArray());

/** Everything the insights need, as day-keyed maps. Small data: load it all. */
export const useCheckins = shared(async () => {
  const [moods, sleep, meals, water] = await Promise.all([
    db.moods.toArray(),
    db.sleep.toArray(),
    db.meals.toArray(),
    db.water.toArray(),
  ]);
  return {
    moods: new Map(moods.flatMap((m) => (m.mood != null ? [[m.day, m.mood] as const] : []))),
    sleep: new Map(sleep.flatMap((s) => (s.hours != null ? [[s.day, s.hours] as const] : []))),
    meals: meals.filter((m) => m.quality != null),
    water: new Map(water.map((w) => [w.day, { count: w.count, goal: w.goal }] as const)),
  };
});

/** The meals of a day that are noted down: a photo is enough, and so is a mark. */
export function useMealsLogged(day: Day | null): ReadonlySet<MealSlot> {
  return (
    useLiveQuery(async () => {
      if (!day) return NO_MEALS;
      const [marks, photos] = await Promise.all([db.meals.where("day").equals(day).toArray(), db.photos.where("day").equals(day).toArray()]);
      return new Set(MEAL_SLOTS.filter((s) => marks.some((m) => m.slot === s && m.quality != null) || photos.some((p) => p.kind === "meal" && p.tag === s)));
    }, [day]) ?? NO_MEALS
  );
}
const NO_MEALS: ReadonlySet<MealSlot> = new Set();

/** One day's check-ins, for the Today cards. */
export function useDayCheckin(day: Day | null) {
  return useLiveQuery(async () => (day ? checkinOf(day) : undefined), [day]);
}
async function checkinOf(day: Day) {
  const [mood, sleep, meals] = await Promise.all([
    db.moods.get(day),
    db.sleep.get(day),
    db.meals.where("day").equals(day).toArray(),
  ]);
  return {
    mood: mood?.mood ?? null,
    sleep: sleep?.hours ?? null,
    meals: Object.fromEntries(meals.map((m) => [m.slot, m.quality])) as Partial<Record<MealSlot, MealQuality | null>>,
  };
}

/**
 * What each day logged, reduced to what the to-do list needs (for the week strip).
 * `days` is passed as one string so the query only reruns when the week changes.
 */
export function useDayFacts(days: Day[] | null) {
  const key = days?.join(",") ?? "";
  return useLiveQuery(async () => {
    if (!key) return undefined;
    const list = key.split(",") as Day[];
    const [water, stands, moods, sleep, notes, weights, meals, pages, skips, plates] = await Promise.all([
      db.water.bulkGet(list),
      db.stands.bulkGet(list),
      db.moods.bulkGet(list),
      db.sleep.bulkGet(list),
      db.notes.bulkGet(list),
      db.weights.bulkGet(list),
      db.meals.where("day").anyOf(list).toArray(),
      db.entries.bulkGet(list.map((d) => `journal|${d}`)),
      db.entries.bulkGet(list.map((d) => `meal-skip|${d}`)),
      db.photos.where("day").anyOf(list).toArray(),
    ]);
    return new Map<Day, DayFacts>(
      list.map((d, i) => [
        d,
        {
          water: water[i]?.count ?? 0,
          stand: stands[i]?.count ?? 0,
          mood: moods[i]?.mood != null,
          sleep: sleep[i]?.hours != null,
          note: Boolean(notes[i]?.body) || Boolean(pages[i] && !pages[i]!.deleted && String(pages[i]!.data.text ?? "").trim()),
          weight: Boolean(weights[i] && !weights[i]!.deleted),
          meals: MEAL_SLOTS.filter((x) => meals.some((m) => m.day === d && m.slot === x && m.quality != null) || plates.some((p) => p.day === d && p.kind === "meal" && p.tag === x)).length,
          mealsSkipped: skips[i] && !skips[i]!.deleted && Array.isArray(skips[i]!.data.slots) ? (skips[i]!.data.slots as unknown[]).length : 0,
        },
      ]),
    );
  }, [key]);
}

/** Gym machines in display order (archived ones last, flagged). */
export function useNotes() {
  return useLiveQuery(async () => {
    const rows = await db.notes.toArray();
    return new Map(rows.flatMap((n) => (n.body ? [[n.day, n.body] as const] : [])));
  }, []);
}

export function useMachines() {
  return useLiveQuery(async () => (await db.machines.toArray()).sort((a, b) => a.sortOrder - b.sortOrder), []);
}

/** Every live workout set, oldest first. Even years of sets are small. */
export function useSets() {
  return useLiveQuery(listSets, []);
}

/** Body-fat readings from the watch or a smart scale, oldest first. */
export function useWatchFat() {
  return useLiveQuery(() => watchFat(), []);
}

/** What the watch imported for a day (steps, resting heart rate, sleep…). Android app only. */
/** The watch's values by day, from a day on (60 days is plenty for the insights). */
const watchFrom = sharedBy((from: Day) => watchDays(from));
export function useWatchDays(from: Day | null) {
  return (from ? watchFrom(from) : useNothing)();
}

export function useImported(day: Day | null) {
  return useLiveQuery(() => (day ? readImported(day) : undefined), [day]);
}

/** Live entries of one kind, newest first. `undefined` while loading. */
const kindOf = async (kind: string): Promise<Entry[]> => {
  const rows = await db.entries.where("kind").equals(kind).toArray();
  return rows.filter((e) => !e.deleted).sort((a, b) => (b.day ?? "").localeCompare(a.day ?? "") || b.updatedAt.localeCompare(a.updatedAt));
};
const entriesOf = sharedBy(kindOf);
export function useEntries(kind: string): Entry[] | undefined {
  return entriesOf(kind)();
}

/** What Home's first card needs of a day, in one answer. `warmDay` asks for it while Life is still starting,
 *  so the card is there together with the rest of Home and not a moment after it. */
const wholeDay = sharedBy(async (key: string) => {
  const [day, kind] = key.split(" ");
  const [water, checkin, watch, rows] = await Promise.all([db.water.get(day), checkinOf(day), readImported(day), kindOf(kind)]);
  return { water: water ?? null, checkin, watch, rows };
});
export function useWholeDay(day: Day, kind: string) {
  return wholeDay(`${day} ${kind}`)();
}
export function warmDay(kind: string): void {
  useDoneDays.warm();
  useHabits.warm();
  wholeDay(`${todayIn()} ${kind}`).warm();
}

// One subscription for the whole app, like the settings above: some thirty places on a page ask for these,
// and a page coming back would show the defaults for a moment first.
let prefsNow: Prefs = DEFAULT_PREFS;
let prefsRead = false;
let prefsSub: { unsubscribe(): void } | null = null;
const prefsListeners = new Set<() => void>();
function subscribePrefs(cb: () => void) {
  prefsSub ??= liveQuery(() => db.entries.get("prefs")).subscribe({
    next: (e) => {
      const next = e && !e.deleted ? normalizePrefs(e.data) : DEFAULT_PREFS;
      if (prefsRead && JSON.stringify(next) === JSON.stringify(prefsNow)) return;
      prefsRead = true;
      prefsNow = next;
      prefsListeners.forEach((l) => l());
    },
  });
  prefsListeners.add(cb);
  return () => void prefsListeners.delete(cb);
}

/** False until the saved preferences are in: what `usePrefs` gives before that are only the defaults. */
export const usePrefsRead = (): boolean => useSyncExternalStore(subscribePrefs, () => prefsRead, () => false);

/** Preferences (always complete: defaults fill whatever isn't saved). */
export function usePrefs(): Prefs {
  return useSyncExternalStore(subscribePrefs, () => prefsNow, () => DEFAULT_PREFS);
}
