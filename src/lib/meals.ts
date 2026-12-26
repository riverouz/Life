import { addDays, type Day } from "./dates";
import { db, MEAL_SLOTS, type MealQuality, type MealSlot } from "./db";
import { putEntry, removeEntry } from "./entries";
import { setMeal } from "./actions";

// What you ate, by name, so a meal you have often is one tap away. Kept as entries
// (they sync and back up like everything else); the healthy/ok/bad mark stays in the
// meals table, untouched.

export const MEAL_NAME_KIND = "mealName";
export const MEAL_FAVS_ID = "meal-favs";
export const mealNameId = (day: Day, slot: MealSlot) => `meal-name|${day}|${slot}`;

export interface NamedMeal {
  day: Day;
  slot: MealSlot;
  name: string;
  quality: MealQuality | null;
}

export interface MealPick {
  name: string;
  quality: MealQuality | null;
  fav: boolean;
  count: number;
}

const norm = (s: string) => s.trim().replace(/\s+/g, " ").toLocaleLowerCase();
export const cleanName = (s: string) => s.trim().replace(/\s+/g, " ").slice(0, 60);

/**
 * Meals to offer for one slot: favourites first, then what you have most at that
 * time of day, then most recent. Same name in any case counts once and keeps its
 * latest spelling and mark.
 */
export function mealPicks(history: readonly NamedMeal[], favs: readonly string[], slot: MealSlot, limit = 6): MealPick[] {
  const favSet = new Set(favs.map(norm));
  const by = new Map<string, MealPick & { last: Day; here: number }>();
  for (const m of [...history].sort((a, b) => a.day.localeCompare(b.day))) {
    const k = norm(m.name);
    if (!k) continue;
    const cur = by.get(k);
    by.set(k, {
      name: cleanName(m.name),
      quality: m.quality ?? cur?.quality ?? null,
      fav: favSet.has(k),
      count: (cur?.count ?? 0) + 1,
      here: (cur?.here ?? 0) + (m.slot === slot ? 1 : 0),
      last: m.day,
    });
  }
  // A favourite you haven't logged yet (or lost from history) still shows.
  for (const f of favs) {
    const k = norm(f);
    if (k && !by.has(k)) by.set(k, { name: cleanName(f), quality: null, fav: true, count: 0, here: 0, last: "" });
  }
  return [...by.values()]
    .sort((a, b) => Number(b.fav) - Number(a.fav) || b.here - a.here || b.count - a.count || b.last.localeCompare(a.last))
    .slice(0, limit)
    .map(({ name, quality, fav, count }) => ({ name, quality, fav, count }));
}

export interface SlotState {
  quality: MealQuality | null;
  name: string | null;
}

/** Yesterday's meals that today hasn't logged yet: what "Same as yesterday" fills in. */
export function repeatable(yesterday: Partial<Record<MealSlot, SlotState>>, today: Partial<Record<MealSlot, SlotState>>): MealSlot[] {
  return MEAL_SLOTS.filter((s) => {
    const y = yesterday[s];
    const t = today[s];
    return (y?.quality != null || !!y?.name) && t?.quality == null && !t?.name;
  });
}

export function toggleFav(favs: readonly string[], name: string): string[] {
  const k = norm(name);
  return favs.some((f) => norm(f) === k) ? favs.filter((f) => norm(f) !== k) : [...favs, cleanName(name)];
}

// --- Reads and writes -----------------------------------------------------------

/** Named meals from the last `days` days, joined with their healthy/ok/bad mark. */
export async function mealHistory(today: Day, days = 60): Promise<NamedMeal[]> {
  const from = addDays(today, -days);
  const [names, marks] = await Promise.all([db.entries.where("kind").equals(MEAL_NAME_KIND).toArray(), db.meals.where("day").aboveOrEqual(from).toArray()]);
  const mark = new Map(marks.map((m) => [m.key, m.quality]));
  return names.flatMap((e) => {
    const name = typeof e.data.name === "string" ? e.data.name : "";
    const slot = e.data.slot as MealSlot;
    if (e.deleted || !e.day || e.day < from || !name || !MEAL_SLOTS.includes(slot)) return [];
    return [{ day: e.day, slot, name, quality: mark.get(`${e.day}|${slot}`) ?? null }];
  });
}

export async function mealFavs(): Promise<string[]> {
  const e = await db.entries.get(MEAL_FAVS_ID);
  const names = e && !e.deleted ? e.data.names : null;
  return Array.isArray(names) ? names.filter((n): n is string => typeof n === "string") : [];
}

export async function saveMealFavs(names: string[]) {
  await putEntry({ id: MEAL_FAVS_ID, kind: "mealFavs", data: { names } });
}

/** Names one meal. An empty name clears it. */
export async function setMealName(day: Day, slot: MealSlot, name: string | null) {
  const clean = name ? cleanName(name) : "";
  if (!clean) return removeEntry(mealNameId(day, slot));
  await putEntry({ id: mealNameId(day, slot), kind: MEAL_NAME_KIND, day, data: { slot, name: clean } });
}

export async function slotStates(day: Day): Promise<Partial<Record<MealSlot, SlotState>>> {
  const [marks, names] = await Promise.all([db.meals.where("day").equals(day).toArray(), db.entries.bulkGet(MEAL_SLOTS.map((s) => mealNameId(day, s)))]);
  const out: Partial<Record<MealSlot, SlotState>> = {};
  MEAL_SLOTS.forEach((s, i) => {
    const n = names[i];
    const name = n && !n.deleted && typeof n.data.name === "string" ? n.data.name : null;
    const quality = marks.find((m) => m.slot === s)?.quality ?? null;
    if (quality != null || name) out[s] = { quality, name };
  });
  return out;
}

/** Copies the given slots from one day to another (mark and name). */
export async function copyMeals(from: Partial<Record<MealSlot, SlotState>>, day: Day, slots: MealSlot[]) {
  for (const s of slots) {
    const y = from[s];
    if (!y) continue;
    if (y.quality != null) await setMeal(day, s, y.quality);
    if (y.name) await setMealName(day, s, y.name);
  }
}

// Skipped meals ---------------------------------------------------------------
// A meal you didn't eat on purpose. Kept as one entry per day, because the meals table
// only takes healthy, ok or bad. A skip never counts against you.

export const MEAL_SKIP_KIND = "mealSkip";
export const mealSkipId = (day: Day) => `meal-skip|${day}`;

/** The skipped slots stored in an entry's data, cleaned. */
export function skippedOf(data: Record<string, unknown> | undefined): MealSlot[] {
  const raw = Array.isArray(data?.slots) ? data.slots : [];
  return MEAL_SLOTS.filter((s) => raw.includes(s));
}

/** Marks or unmarks one meal as skipped. Marking it clears any healthy/ok/bad mark on it. */
export async function setSkipped(day: Day, slot: MealSlot, on: boolean) {
  const cur = await db.entries.get(mealSkipId(day));
  const now = new Set(cur && !cur.deleted ? skippedOf(cur.data) : []);
  if (on) now.add(slot);
  else now.delete(slot);
  if (on) await setMeal(day, slot, null);
  if (now.size === 0) return removeEntry(mealSkipId(day));
  await putEntry({ id: mealSkipId(day), kind: MEAL_SKIP_KIND, day, data: { slots: MEAL_SLOTS.filter((s) => now.has(s)) } });
}

/**
 * Whether the day's meals are done. `perDay` is how many you eat (1 to 3; 0 means it varies,
 * so one logged meal is enough). Every meal logged or skipped also counts as done.
 */
export function mealsGoalFor(perDay: number, ramadan: boolean): number {
  const goal = perDay >= 1 && perDay <= 3 ? perDay : 1;
  return ramadan ? Math.min(goal, 2) : goal;
}

// Snack metadata and meal balance tags ----------------------------------------
// Kept in `entries` so Supabase meal_logs slot/quality CHECK constraints stay valid.
export type MealTag = "protein" | "veggies" | "light";
export const SNACK_META_KIND = "snackMeta";
export const snackMetaId = (day: Day) => `snack-meta|${day}`;
export const MEAL_TAG_KIND = "mealTags";
export const mealTagsId = (day: Day, slot: string) => `meal-tags|${day}|${slot}`;

export async function getSnackMeta(day: Day): Promise<{ name: string | null; quality: MealQuality | null; skipped: boolean }> {
  const e = await db.entries.get(snackMetaId(day));
  if (!e || e.deleted) return { name: null, quality: null, skipped: false };
  const q = e.data.quality;
  return {
    name: typeof e.data.name === "string" ? e.data.name : null,
    quality: q === "healthy" || q === "ok" || q === "bad" ? q : null,
    skipped: Boolean(e.data.skipped),
  };
}

export async function setSnackMeta(day: Day, patch: Partial<{ name: string | null; quality: MealQuality | null; skipped: boolean }>) {
  const cur = await getSnackMeta(day);
  const next = {
    name: patch.name !== undefined ? (patch.name ? cleanName(patch.name) : null) : cur.name,
    quality: patch.quality !== undefined ? patch.quality : patch.skipped ? null : cur.quality,
    skipped: patch.skipped !== undefined ? patch.skipped : cur.skipped,
  };
  if (!next.name && !next.quality && !next.skipped) return removeEntry(snackMetaId(day));
  await putEntry({ id: snackMetaId(day), kind: SNACK_META_KIND, day, data: next });
}

export async function getMealTags(day: Day, slot: string): Promise<MealTag[]> {
  const e = await db.entries.get(mealTagsId(day, slot));
  const raw = e && !e.deleted ? e.data.tags : null;
  return Array.isArray(raw) ? raw.filter((t): t is MealTag => t === "protein" || t === "veggies" || t === "light") : [];
}

export async function setMealTags(day: Day, slot: string, tags: MealTag[]) {
  if (!tags.length) return removeEntry(mealTagsId(day, slot));
  await putEntry({ id: mealTagsId(day, slot), kind: MEAL_TAG_KIND, day, data: { slot, tags } });
}
