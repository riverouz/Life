import type { MealSlot } from "./db";
import { MEAL_SLOTS } from "./db";

/**
 * The 30-second evening check-in: only what the watch can't see and you haven't logged.
 * Pure, so the order and the skipping can be tested.
 */
export type EveningStep = "mood" | "meals" | "supps" | "journal";

export interface EveningInput {
  showMood: boolean;
  mood: number | null;
  showMeals: boolean;
  /** How many meals count as a full day (1 to 3). */
  mealsGoal: number;
  meals: Partial<Record<MealSlot, unknown>>;
  skipped: readonly MealSlot[];
  /** Supplements still open today. */
  openSupps: number;
  showNotes: boolean;
  hasJournal: boolean;
}

/** Meal slots still worth asking about tonight: empty, not skipped, and only while short of the day's meals. */
export function openMeals(i: Pick<EveningInput, "mealsGoal" | "meals" | "skipped">): MealSlot[] {
  const settled = MEAL_SLOTS.filter((s) => i.meals[s] || i.skipped.includes(s)).length;
  if (settled >= Math.max(1, i.mealsGoal)) return [];
  return MEAL_SLOTS.filter((s) => !i.meals[s] && !i.skipped.includes(s));
}

export function eveningSteps(i: EveningInput): EveningStep[] {
  const out: EveningStep[] = [];
  if (i.showMood && i.mood == null) out.push("mood");
  if (i.showMeals && openMeals(i).length) out.push("meals");
  if (i.openSupps > 0) out.push("supps");
  if (i.showNotes && !i.hasJournal) out.push("journal");
  return out;
}

/** From 7:30 PM the top card offers the check-in instead of the next row. */
export const EVENING_FROM = "19:30";
export function isEvening(now: string): boolean {
  return now >= EVENING_FROM;
}

const mins = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return ((h || 0) * 60 + (m || 0)) % 1440;
};

/** Wind-down runs from an hour before bed until you wake, across midnight. */
export function windingDown(now: string, bed: string, wake: string): boolean {
  const start = (mins(bed) - 60 + 1440) % 1440;
  const span = (mins(wake) - start + 1440) % 1440;
  return (mins(now) - start + 1440) % 1440 < span;
}
