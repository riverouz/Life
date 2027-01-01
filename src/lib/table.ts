import { dayRange, type Day } from "./dates";
import type { MealSlot as Core, Photo } from "./db";
import { dishKey } from "./dishNames";
import type { MealSlot } from "./duo/types";
import type { NamedMeal } from "./meals";

/** What was on the table, to look back on. Only what was there: no marks, no verdicts, no amounts. */
export const TABLE_SLOTS: readonly MealSlot[] = ["breakfast", "lunch", "dinner", "snack"];
export type Plate = { day: Day; slot: MealSlot; photo: Photo | null; name: string | null; /** Not eaten, and said so. */ skipped: boolean };
export type Eaten = {
  photos: readonly Photo[]; names: readonly Pick<NamedMeal, "day" | "slot" | "name">[];
  /** Meals told by a mark alone, "day|slot". */ told: ReadonlySet<string>; /** Skipped ones, the same way. */ skipped: ReadonlySet<string>;
};

/** Every meal there is something about, oldest first, in the order of the day. The last photo of a meal is the one that counts. */
export function platesOf(e: Eaten, from: Day, to: Day): Plate[] {
  const pic = new Map<string, Photo>(), name = new Map(e.names.map((n) => [`${n.day}|${n.slot}`, n.name]));
  for (const p of e.photos) { const k = `${p.day}|${p.tag}`, was = pic.get(k); if (p.kind === "meal" && (!was || was.at <= p.at)) pic.set(k, p); }
  return dayRange(from, to).flatMap((day) => TABLE_SLOTS.flatMap((slot): Plate[] => {
    const k = `${day}|${slot}`, photo = pic.get(k) ?? null, called = name.get(k) ?? null, full = !!photo || !!called || e.told.has(k), skipped = !full && e.skipped.has(k);
    return full || skipped ? [{ day, slot, photo, name: called, skipped }] : [];
  }));
}
export const eaten = (plates: readonly Plate[]) => plates.filter((p) => !p.skipped);

export type Dish = { key: string; name: string; n: number; last: Day; photo: Photo | null };
/** The dishes that came most often, by name, each with its newest photo. */
export function dishesOf(plates: readonly Plate[]): Dish[] {
  const by = new Map<string, Dish>();
  for (const p of eaten(plates)) {
    if (!p.name) continue;
    const key = dishKey(p.name), was = by.get(key);
    by.set(key, { key, name: p.name, n: (was?.n ?? 0) + 1, last: p.day, photo: p.photo ?? was?.photo ?? null });
  }
  return [...by.values()].sort((a, b) => b.n - a.n || b.last.localeCompare(a.last) || a.key.localeCompare(b.key));
}

export type Hour = { slot: Core; /** Minutes after midnight, past 1440 for after midnight. */ usual: number; all: number[] };
/** Fewer photos of a meal than this and its hour is not a habit yet. */
export const HOUR_FROM = 3;
/** When the meals of the day were, by the hour their photos were taken. A photo added on a later day says nothing about that. */
export function hoursOf(plates: readonly Plate[], minuteOf: (at: string) => { day: Day; minute: number }, nextDay: (d: Day) => Day): Hour[] {
  return (["breakfast", "lunch", "dinner"] as const).flatMap((slot) => {
    const all = plates.flatMap((p) => {
      if (p.slot !== slot || !p.photo) return [];
      const t = minuteOf(p.photo.at);
      if (!Number.isFinite(t.minute)) return [];
      return t.day === p.day ? [t.minute] : t.day === nextDay(p.day) && t.minute < 240 ? [1440 + t.minute] : [];
    }).sort((a, b) => a - b);
    return all.length < HOUR_FROM ? [] : [{ slot, usual: all[all.length >> 1], all }];
  });
}
