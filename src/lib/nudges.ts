import type { DayPart } from "./todo";

/** A sensible ping time for each part of the day: breakfast, lunch, before bed. */
export const PART_TIME: Record<DayPart, string> = { morning: "09:00", day: "13:00", evening: "21:30" };

export function partTime(part: DayPart): string {
  return PART_TIME[part];
}

/** Water ping choices, in minutes. */
export const WATER_EVERY = [60, 90, 120] as const;
