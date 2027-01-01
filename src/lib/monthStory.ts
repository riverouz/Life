import { addDays, monthEnd, dayRange, type Day } from "./dates";
import type { Habit } from "./db";
import { isDue, scheduleOf } from "./schedule";
import { walk } from "./run";
import type { Finding, StatId } from "./stats";
import { dishesOf, eaten, type Dish, type Plate } from "./table";

/** A month in a few pictures. All sums, no screen. A page needs enough of a month behind it, and nothing here is a verdict. */
export type MonthPage = "days" | "habit" | "nights" | "walk" | "weight" | "mood" | "food" | "found" | "two" | "next";
export type MonthKept = { h: Habit; kept: number; due: number; best: number };
export type MonthTale = {
  /** Every day of the month, the ones still ahead too. */
  days: Day[];
  pages: MonthPage[];
  habits: { v: (number | null)[]; avg: number; was: number | null; full: number };
  star: MonthKept | null; others: MonthKept[];
  nights: { v: (number | null)[]; avg: number; was: number | null; long: number };
  steps: { sum: number; km: number; best: { day: Day; value: number } | null };
  weight: { from: number; to: number; points: { i: number; kg: number }[] } | null;
  mood: { counts: number[]; noted: number };
  /** What was on the table: the plates themselves, how many days had one, and the dishes that came most. */
  food: { plates: Plate[]; days: number; dishes: Dish[] };
  found: Finding | null;
  /** What would gain most from going first next month, weakest first. */
  next: MonthKept[];
};
/** Days of a month that have to be noted before it is told. */
export const ENOUGH_DAYS = 8;
/** A step is about 70 cm. Used only where the watch gave no distance. */
const STEP_KM = 0.0007;

/** Places every Iraqi knows, by how far they are from Baghdad: the longer of the ways there, so it's never said too early. */
export const PLACES = [["baqubah", 65], ["karbala", 110], ["samarra", 135], ["najaf", 185], ["kirkuk", 290], ["erbil", 380], ["mosul", 420], ["basra", 570]] as const;
export type Place = (typeof PLACES)[number][0];

const mean = (xs: readonly number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);

/** Which month is worth telling: the last one while the new one has hardly begun, then this one so far. */
export function monthToTell(today: Day): Day {
  const first = `${today.slice(0, 7)}-01`;
  return Number(today.slice(8)) < 12 ? `${addDays(first, -1).slice(0, 7)}-01` : first;
}
/** The first days of a month, when the one before it is offered on Home. */
export const freshMonth = (today: Day) => Number(today.slice(8)) <= 5;

export function monthTale(i: {
  /** The month's first day. */ start: Day; today: Day;
  series: Record<StatId, ReadonlyMap<Day, number>>; km: ReadonlyMap<Day, number>;
  habits: readonly Habit[]; done: ReadonlyMap<string, ReadonlySet<Day>>; away: (d: Day) => boolean;
  whole?: number; found?: Finding | null; plates?: readonly Plate[];
}): MonthTale | null {
  const days = dayRange(i.start, monthEnd(i.start)), prevStart = `${addDays(i.start, -1).slice(0, 7)}-01`;
  const of = (id: StatId, list = days) => list.map((d) => (d <= i.today ? (i.series[id].get(d) ?? null) : null));
  const got = (v: (number | null)[]) => v.filter((x): x is number => x !== null);
  const before = (id: StatId) => { const v = got(of(id, dayRange(prevStart, addDays(i.start, -1)))); return v.length >= ENOUGH_DAYS ? mean(v) : null; };
  const enough = (v: (number | null)[]) => got(v).length >= ENOUGH_DAYS;

  // Today isn't over, so its habits aren't judged yet.
  const habits = of("habits").map((v, k) => (days[k] === i.today && v !== null && v < 100 ? null : v)), sleep = of("sleep"), steps = of("steps"), moods = got(of("mood"));
  const kept: MonthKept[] = i.habits.map((h) => {
    const s = scheduleOf(h), mine = i.done.get(h.id);
    const seen = days.flatMap((day) => { const on = mine?.has(day) ?? false; return day > i.today || (!on && (i.away(day) || !isDue(s, day) || day === i.today)) ? [] : [{ day, on }]; });
    return { h, kept: seen.filter((x) => x.on).length, due: seen.length, best: walk(seen).best };
  }).filter((x) => x.due > 0);
  const rate = (x: MonthKept) => x.kept / x.due;
  const ranked = kept.filter((x) => x.kept >= 4).sort((a, b) => rate(b) * Math.min(1, b.due / 8) - rate(a) * Math.min(1, a.due / 8) || b.kept - a.kept || a.h.sortOrder - b.h.sortOrder);
  const star = ranked[0] ?? null;
  const next = kept.filter((x) => x.due >= 4 && rate(x) < 0.85 && x !== star).sort((a, b) => rate(a) - rate(b) || b.due - a.due).slice(0, 3);

  const walked = days.filter((d) => d <= i.today && i.series.steps.has(d));
  const km = walked.reduce((n, d) => n + (i.km.get(d) ?? i.series.steps.get(d)! * STEP_KM), 0);
  const top = walked.reduce<Day | null>((b, d) => (!b || i.series.steps.get(d)! > i.series.steps.get(b)! ? d : b), null);

  const scale = days.flatMap((d, k) => { const kg = d <= i.today ? i.series.weight.get(d) : undefined; return kg === undefined ? [] : [{ i: k, kg }]; });
  // The scale jumps from day to day, so a month goes from the middle of its first readings to the middle of its last.
  const third = Math.min(3, Math.floor(scale.length / 2));
  const weight = scale.length >= 4 && scale.at(-1)!.i - scale[0].i >= 10 ? { from: mean(scale.slice(0, third).map((x) => x.kg))!, to: mean(scale.slice(-third).map((x) => x.kg))!, points: scale } : null;

  const counts = [1, 2, 3, 4, 5].map((m) => moods.filter((x) => Math.round(x) === m).length);
  const plates = eaten(i.plates ?? []).filter((p) => p.day >= days[0] && p.day <= days.at(-1)!), food = { plates, days: new Set(plates.map((p) => p.day)).size, dishes: dishesOf(plates) };
  const pages: MonthPage[] = [
    ...(enough(habits) ? ["days" as const] : []),
    ...(star && enough(habits) ? ["habit" as const] : []),
    ...(enough(sleep) ? ["nights" as const] : []),
    ...(enough(steps) ? ["walk" as const] : []),
    ...(weight ? ["weight" as const] : []),
    ...(moods.length >= ENOUGH_DAYS ? ["mood" as const] : []),
    ...(food.days >= ENOUGH_DAYS && (food.dishes.length > 2 || plates.some((p) => p.photo)) ? ["food" as const] : []),
    ...(i.found ? ["found" as const] : []),
    ...(i.whole ? ["two" as const] : []),
    ...(next.length ? ["next" as const] : []),
  ];
  // One picture isn't a story.
  if (pages.filter((p) => p !== "next" && p !== "found").length < 2) return null;
  const nights = got(sleep);
  return {
    days, pages,
    habits: { v: habits, avg: mean(got(habits)) ?? 0, was: before("habits"), full: got(habits).filter((v) => v >= 100).length },
    star, others: ranked.slice(1, 5),
    nights: { v: sleep, avg: mean(nights) ?? 0, was: before("sleep"), long: nights.length ? Math.max(0, sleep.indexOf(Math.max(...nights))) : 0 },
    steps: { sum: got(steps).reduce((a, b) => a + b, 0), km, best: top ? { day: top, value: i.series.steps.get(top)! } : null },
    weight, mood: { counts, noted: moods.length }, food, found: i.found ?? null, next,
  };
}
/** The farthest place the month's walking would have reached, and the next one on the way. */
export function reached(km: number): { past: Place[]; next: Place | null } {
  const safe = Number.isFinite(km) && km > 0 ? km : 0;
  const past = PLACES.filter(([, d]) => safe >= d).map(([p]) => p);
  return { past, next: PLACES[past.length]?.[0] ?? null };
}
