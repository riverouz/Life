import { addDays, type Day } from "./dates";
import type { Habit } from "./db";
import { isDue, scheduleOf } from "./schedule";
import type { StatId } from "./stats";

/** The week as a few pictures, Saturday to Friday. All sums, no screen. A page needs enough of a week behind it. */
export type Kept = { h: Habit; kept: number; due: number; days: (boolean | null)[] };
export type WeekPage = "habits" | "star" | "two" | "nights" | "move" | "water" | "next";
export type WeekTale = {
  days: Day[];
  pages: WeekPage[];
  habits: { v: (number | null)[]; avg: number; was: number | null; best: number };
  star: Kept | null; others: Kept[];
  nights: { v: (number | null)[]; avg: number; was: number | null };
  steps: { v: (number | null)[]; sum: number; best: number };
  water: { v: (number | null)[]; sum: number };
  /** What would gain most from going first next week, weakest first. */
  next: Kept[];
};
export const ENOUGH = 3;
const mean = (xs: readonly number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);

export function weekTale(i: { start: Day; today: Day; series: Record<StatId, ReadonlyMap<Day, number>>; habits: readonly Habit[]; done: ReadonlyMap<string, ReadonlySet<Day>>; away: (d: Day) => boolean; /** Days on which a shared habit was whole. */ whole?: number }): WeekTale | null {
  const days = Array.from({ length: 7 }, (_, k) => addDays(i.start, k)), over = days.map((d) => d <= i.today);
  const of = (id: StatId, from = i.start) => Array.from({ length: 7 }, (_, k) => { const d = addDays(from, k); return d <= i.today ? (i.series[id].get(d) ?? null) : null; });
  const got = (v: (number | null)[]) => v.filter((x): x is number => x !== null);
  const before = (id: StatId) => { const v = got(of(id, addDays(i.start, -7))); return v.length >= ENOUGH ? mean(v) : null; };
  const top = (v: (number | null)[]) => v.reduce<number>((b, x, k) => (x !== null && (v[b] === null || x > v[b]!) ? k : b), Math.max(0, v.findIndex((x) => x !== null)));

  const habits = of("habits"), sleep = of("sleep"), steps = of("steps"), water = of("water");
  const kept: Kept[] = i.habits.map((h) => {
    const s = scheduleOf(h), mine = i.done.get(h.id);
    const list = days.map((d, k) => { const on = mine?.has(d) ?? false; return !over[k] || (i.away(d) && !on) ? null : isDue(s, d) || on ? on : null; });
    // Today isn't over: an open habit isn't missed yet.
    const seen = list.map((x, k) => (days[k] === i.today && x === false ? null : x));
    return { h, kept: seen.filter((x) => x).length, due: seen.filter((x) => x !== null).length, days: list };
  }).filter((x) => x.due > 0);
  const rate = (x: Kept) => x.kept / x.due;
  const ranked = [...kept].filter((x) => x.kept > 0).sort((a, b) => rate(b) - rate(a) || b.kept - a.kept || a.h.sortOrder - b.h.sortOrder);
  const star = ranked[0] && ranked[0].kept >= 2 ? ranked[0] : null;
  const next = kept.filter((x) => x.due >= 2 && rate(x) < 0.85 && x !== star).sort((a, b) => rate(a) - rate(b) || b.due - a.due).slice(0, 3);

  const pages: WeekPage[] = [
    ...(got(habits).length >= ENOUGH ? ["habits" as const] : []),
    ...(star ? ["star" as const] : []),
    ...(i.whole ? ["two" as const] : []),
    ...(got(sleep).length >= ENOUGH ? ["nights" as const] : []),
    ...(got(steps).length >= ENOUGH ? ["move" as const] : []),
    ...(got(water).length >= ENOUGH ? ["water" as const] : []),
    ...(next.length ? ["next" as const] : []),
  ];
  // One picture isn't a story.
  if (pages.filter((p) => p !== "next").length < 2) return null;
  const sum = (v: (number | null)[]) => got(v).reduce((a, b) => a + b, 0);
  return {
    days, pages,
    habits: { v: habits, avg: mean(got(habits)) ?? 0, was: before("habits"), best: top(habits) },
    star, others: ranked.filter((x) => x !== star).slice(0, 4),
    nights: { v: sleep, avg: mean(got(sleep)) ?? 0, was: before("sleep") },
    steps: { v: steps, sum: sum(steps), best: top(steps) },
    water: { v: water, sum: sum(water) },
    next,
  };
}

/** What marks a week as told, in the list of things seen. */
export const tellId = (start: Day) => `tale-${start}`;
