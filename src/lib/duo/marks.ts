import { addDays, daysBetween, type Day } from "../dates";
import type { Word } from "./copy";

/** The round days on the way to the wedding and after it. Both phones know them from the date alone. */
export type Mark = { k: Word; n?: number };
const BEFORE: Record<number, Word> = { 100: "mark.to100", 50: "mark.to50", 30: "mark.to30", 7: "mark.to7", 1: "mark.to1" };

/** The same date some months on, or the last day of a shorter month. */
export function monthsOn(day: Day, months: number): Day {
  const [y, m, d] = day.split("-").map(Number);
  if (!Number.isFinite(y) || !Number.isFinite(m) || !Number.isFinite(d) || !Number.isFinite(months)) return day;
  const to = new Date(Date.UTC(y, m - 1 + months, 1));
  const last = new Date(Date.UTC(to.getUTCFullYear(), to.getUTCMonth() + 1, 0)).getUTCDate();
  return `${to.getUTCFullYear()}-${String(to.getUTCMonth() + 1).padStart(2, "0")}-${String(Math.min(d, last)).padStart(2, "0")}`;
}
export const yearsOn = (day: Day, years: number): Day => monthsOn(day, years * 12);

export function markOf(today: Day, wedding: Day | null): Mark | null {
  if (!wedding) return null;
  const left = daysBetween(today, wedding);
  if (left > 0) return BEFORE[left] ? { k: BEFORE[left] } : null;
  if (left === 0) return { k: "days.wed" };
  if (left === -100) return { k: "mark.100" };
  if (today === monthsOn(wedding, 1)) return { k: "mark.month" };
  if (today === monthsOn(wedding, 6)) return { k: "mark.half" };
  const n = +today.slice(0, 4) - +wedding.slice(0, 4);
  return n > 0 && today === yearsOn(wedding, n) ? (n === 1 ? { k: "mark.year1" } : { k: "mark.year", n }) : null;
}

/** The house on the hill: what stands there after so many days of marriage. */
export const HOUSE = { walls: 8, door: 14, windows: 21, chimney: 30, tree: 60, fence: 90, lantern: 180, flag: 365 } as const;
export type Built = keyof typeof HOUSE;
export const houseOf = (daysMarried: number): Set<Built> => new Set((Object.keys(HOUSE) as Built[]).filter((k) => daysMarried >= HOUSE[k]));
/** The day it was finished with everything but the flag. */
export const homeBy = (wedding: Day): Day => addDays(wedding, HOUSE.lantern);
