"use client";
import { useLayoutEffect, useMemo, useState } from "react";
import { calmDays } from "@/lib/calm";
import { addDays, type Day } from "@/lib/dates";
import { VITAL_KIND } from "@/lib/routines";
import type { Entry, Habit, Settings, StandLog } from "@/lib/db";
import { keepLast } from "@/lib/keepLast";
import { EMPTY_DAYS, useAllStands, useCheckins, useDoneDays, useEntries, useHabits, usePrefs, useSettings, useWaists, useWatchDays, useWeights, useWholeDay } from "@/lib/hooks";
import { clock, type LogAt } from "@/lib/log";
import { isDue, scheduleOf } from "@/lib/schedule";
import { USUAL_GOAL, type Factor, type StatId } from "@/lib/stats";
import { trueStart } from "@/lib/habitMonth";
import { dayIsAway, habitStats, type HabitStats } from "@/lib/streaks";
import { TASK_KIND, tasksFor, tasksOf, type Task } from "@/lib/brainDump";
import { firstOn, type Prefs } from "@/lib/prefs";
import type { IconName } from "../../Icon";

const goalsOf = (p: Pick<Prefs, "goals">) => ({ steps: p.goals.steps ?? USUAL_GOAL.steps, sleep: p.goals.sleep ?? USUAL_GOAL.sleep });

/** How each number looks everywhere: its picture, its colour, and where it is entered, if a hand can. */
export const LOOK: Record<StatId, { icon: IconName; hue: string; at?: LogAt }> = {
  habits: { icon: "check", hue: "var(--p-mine)", at: "habits" }, sleep: { icon: "moon", hue: "var(--p-sleep)", at: "sleep" }, steps: { icon: "steps", hue: "var(--v-steps)" },
  weight: { icon: "scale", hue: "var(--v-weight)", at: "weight" }, heart: { icon: "heart", hue: "var(--v-heart)" }, water: { icon: "drop", hue: "var(--p-water)", at: "water" },
  mood: { icon: "smile", hue: "var(--v-mood)", at: "mood" }, energy: { icon: "flame", hue: "var(--p-gym)", at: "energy" }, stand: { icon: "stand", hue: "var(--v-stand)", at: "stand" }, calm: { icon: "leaf", hue: "var(--v-calm)" },
  drinks: { icon: "coffee", hue: "var(--v-cup)", at: "drinks" }, waist: { icon: "ruler", hue: "var(--v-weight)", at: "waist" }, deep: { icon: "moon", hue: "var(--p-sleep)" }, oxygen: { icon: "wind", hue: "var(--p-water)" }, fat: { icon: "scale", hue: "var(--v-stand)" },
};

/** A number in words. `avg` allows the decimal a mean has and a day hasn't. */
export function told(id: StatId, v: number, avg = false): string {
  if (id === "sleep") return clock(v);
  if (id === "deep") return clock(v / 60);
  if (id === "habits" || id === "oxygen") return `${Math.round(v)}%`;
  if (id === "fat") return `${v.toFixed(1)}%`;
  if (id === "weight" || id === "waist") return v.toFixed(1);
  if (id === "steps") return (avg ? Math.round(v / 10) * 10 : Math.round(v)).toLocaleString("en-US");
  if (id === "heart") return String(Math.round(v));
  return avg && v % 1 ? v.toFixed(1) : String(Math.round(v));
}

type Asked<T> = NonNullable<T>;
const countSeries = keepLast((c: Asked<ReturnType<typeof useCheckins>>, watch: Asked<ReturnType<typeof useWatchDays>>, weights: Asked<ReturnType<typeof useWeights>>, waists: Asked<ReturnType<typeof useWaists>>, energy: Entry[], drinks: Entry[], breaths: Entry[], still: Entry[], vitals: Entry[], lists: Asked<ReturnType<typeof useHabits>>, done: Asked<ReturnType<typeof useDoneDays>>, settings: Settings, stands: StandLog[], from: Day, today: Day): Record<StatId, Map<Day, number>> => {
  const seen = <K extends "steps" | "resting" | "deep" | "spo2" | "fat">(k: K) => new Map([...watch].flatMap(([d, x]) => (x[k] ? [[d, x[k] as number] as const] : [])));
  const heart = seen("resting"), oxygen = seen("spo2"), fat = seen("fat");
  for (const e of vitals) {
    if (!e.day || e.deleted) continue;
    if (!heart.has(e.day) && typeof e.data.rhr === "number") heart.set(e.day, e.data.rhr);
    if (!oxygen.has(e.day) && typeof e.data.spo2 === "number") oxygen.set(e.day, e.data.spo2);
    if (!fat.has(e.day) && typeof e.data.bf === "number") fat.set(e.day, e.data.bf);
  }
  const cups = new Map<Day, number>();
  for (const e of drinks) if (e.day && ["tea", "coffee"].includes(String(e.data.type))) cups.set(e.day, (cups.get(e.day) ?? 0) + 1);
  const kept = new Map<Day, number>();
  for (let d = from; d <= today; d = addDays(d, 1)) {
    if (dayIsAway(d, settings.awayFrom, settings.awayUntil)) continue;
    const due = lists.habits.filter((h) => isDue(scheduleOf(h), d));
    if (due.length) kept.set(d, (100 * due.filter((h) => done.get(h.id)?.has(d)).length) / due.length);
  }
  return {
    habits: kept, sleep: new Map([...c.sleep].filter(([, h]) => h > 0)), steps: seen("steps"), weight: new Map(weights.map((x) => [x.day, x.weightKg])), heart,
    water: new Map([...c.water].flatMap(([d, x]) => (x.count > 0 ? [[d, x.count] as const] : []))), mood: new Map(c.moods),
    energy: new Map(energy.flatMap((e) => (e.day && Number(e.data.level) ? [[e.day, Number(e.data.level)] as const] : []))),
    stand: new Map(stands.filter((x) => x.count > 0).map((x) => [x.day, x.count])), drinks: cups, calm: calmDays([...breaths, ...still]), waist: new Map(waists.map((x) => [x.day, x.cm])), deep: seen("deep"), oxygen, fat,
  };
});

/** Everything there is to look back on, by day, as far as the longest view reaches. */
export function useSeries(today: Day): Record<StatId, Map<Day, number>> | null {
  const from = addDays(today, -365);
  const c = useCheckins(), watch = useWatchDays(from), weights = useWeights(), waists = useWaists(), energy = useEntries("energy"), drinks = useEntries("drink"), breaths = useEntries("breathe"), still = useEntries("calm"), vitals = useEntries(VITAL_KIND);
  const lists = useHabits(), done = useDoneDays(), settings = useSettings(), stands = useAllStands();
  if (!c || !watch || !weights || !waists || !energy || !drinks || !breaths || !still || !vitals || !lists || !done || !settings || !stands) return null;
  return countSeries(c, watch, weights, waists, energy, drinks, breaths, still, vitals, lists, done, settings, stands, from, today);
}

/** What each number is measured against, where there is something to reach. */
export function useGoals(): Partial<Record<StatId, number>> {
  const s = useSettings(), own = goalsOf(usePrefs());
  return { habits: 100, ...own, water: s?.waterGoal || 8, stand: s?.standGoal || 8, ...(s?.goalWeightKg ? { weight: s.goalWeightKg } : {}) };
}

/** Up to this many cups of tea and coffee is a day with few of them. */
export const FEW_CUPS = 2;
/** Things a day had or hadn't: each habit, and the big numbers against their goal. */
export function factorsOf(series: Record<StatId, Map<Day, number>>, goals: Partial<Record<StatId, number>>, habits: readonly Habit[], done: ReadonlyMap<string, ReadonlySet<Day>>): Factor[] {
  const over = (id: StatId): Factor => ({ id, on: (d) => { const v = series[id].get(d); return v === undefined ? null : v >= (goals[id] ?? 0); } });
  const cups: Factor = { id: "drinks", on: (d) => { const v = series.drinks.get(d); return v === undefined ? null : v <= FEW_CUPS; } };
  // Before the first time it was tried, a day without it says nothing.
  const since = [...series.calm.keys()].sort()[0], calm: Factor = { id: "calm", on: (d) => (since === undefined || d < since ? null : series.calm.has(d)) };
  return [over("steps"), over("water"), over("sleep"), cups, calm, ...habits.map((h): Factor => { const s = scheduleOf(h), mine = done.get(h.id) ?? EMPTY_DAYS; return { id: h.id, on: (d) => (d < h.startDay ? null : mine.has(d) ? true : isDue(s, d) ? false : null) }; })];
}

/** A habit's run and rate, with days ticked before it was added counted in. */
export function statsOf(h: Habit, mine: ReadonlySet<Day>, today: Day, off: { awayFrom: Day | null; awayUntil: Day | null }): HabitStats {
  const s = scheduleOf(h), away = (d: Day) => dayIsAway(d, off.awayFrom, off.awayUntil);
  return habitStats(mine, trueStart(s, mine, away), today, s, away);
}

const minutes = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3));
/** Which open habit comes first: the one picked for it, then what's due by the clock, then what has no hour, then what is still ahead, and last what ticks itself. */
export function inTurn(list: readonly Habit[], now: number, auto: Record<string, unknown> = {}, first: string | null = null): Habit[] {
  const rank = (h: Habit) => { if (h.id === first) return -1; if (auto[h.id]) return 3e4; const at = scheduleOf(h).remindAt; if (!at) return 1e4; const m = minutes(at); return m <= now + 30 ? m : 2e4 + m; };
  return [...list].sort((a, b) => rank(a) - rank(b) || a.kind.localeCompare(b.kind) || a.sortOrder - b.sortOrder);
}

/** A thing to do once, in the shape of a habit, so it lies in the same pile. */
export const asHabit = (x: Task): Habit => ({ id: x.id, name: x.title, emoji: x.emoji, kind: "habit", sortOrder: 1e3, startDay: x.day, archived: false, remindAt: x.time, frequency: "daily", everyN: 1, days: "", updatedAt: "", dirty: 0 });

/** Supplements taken at the same hour lie on Home as one card, so one tap is enough. */
export const BOX = "box:";
export function boxed(pile: readonly Habit[]): { pile: Habit[]; boxes: ReadonlyMap<string, Habit[]> } {
  const by = new Map<string, Habit[]>();
  for (const h of pile) if (h.kind === "supplement") { const k = scheduleOf(h).remindAt ?? ""; by.set(k, [...(by.get(k) ?? []), h]); }
  const boxes = new Map<string, Habit[]>();
  const out = pile.flatMap((h): Habit[] => {
    const mine = h.kind === "supplement" ? by.get(scheduleOf(h).remindAt ?? "")! : [];
    if (mine.length < 2) return [h];
    if (mine[0] !== h) return [];
    const id = BOX + mine.map((x) => x.id).join();
    boxes.set(id, mine);
    return [{ ...h, id, name: id, emoji: "💊" }];
  });
  return { pile: out, boxes };
}

/** Today as three rings and a list: habits, moving (or the night, on a phone with no watch) and water. */
export function useMyDay(today: Day) {
  const settings = useSettings(), prefs = usePrefs(), lists = useHabits(), done = useDoneDays(), whole = useWholeDay(today, TASK_KIND);
  // The clock, looked at when the page comes up: the order must not change under a finger.
  const [now, setNow] = useState<number | null>(null);
  useLayoutEffect(() => {
    const look = () => { if (document.visibilityState === "visible") { const d = new Date(); setNow(d.getHours() * 60 + d.getMinutes()); } };
    look();
    document.addEventListener("visibilitychange", look);
    return () => document.removeEventListener("visibilitychange", look);
  }, []);
  return useMemo(() => {
    if (!settings || !lists || !done || !whole || now === null) return null;
    const { water, checkin, watch, rows } = whole;
    const all = [...lists.habits, ...(settings.supplementsEnabled ? lists.supplements : [])];
    const has = (h: Habit, d: Day) => done.get(h.id)?.has(d) ?? false;
    const away = dayIsAway(today, settings.awayFrom, settings.awayUntil);
    const due = inTurn(all.filter((h) => isDue(scheduleOf(h), today) || has(h, today)), now, prefs.auto, firstOn(prefs.first, today));
    // Things to do once lie in the pile too, but the ring is only about habits.
    const tasks = tasksFor(tasksOf(rows), today), once = new Map(tasks.map((x) => [x.id, x]));
    const pile = tasks.length ? inTurn([...due, ...tasks.map(asHabit)], now, prefs.auto, firstOn(prefs.first, today)) : due;
    const yday = addDays(today, -1);
    const missed = dayIsAway(yday, settings.awayFrom, settings.awayUntil) ? [] : all.filter((h) => isDue(scheduleOf(h), yday) && !has(h, yday));
    const aim = goalsOf(prefs);
    const glasses = water?.count ?? 0, goal = settings.waterGoal || 8, slept = checkin.sleep;
    const did = due.filter((h) => has(h, today)).length;
    const rings: { id: StatId; v: number; big: string; of: string }[] = [
      { id: "habits", v: due.length ? did / due.length : 0, big: String(did), of: String(due.length) },
      watch.steps !== undefined ? { id: "steps", v: watch.steps / aim.steps, big: watch.steps.toLocaleString("en-US"), of: aim.steps.toLocaleString("en-US") } : { id: "sleep", v: (slept ?? 0) / aim.sleep, big: slept ? clock(slept) : "0", of: clock(aim.sleep) },
      { id: "water", v: glasses / goal, big: String(glasses), of: String(goal) },
    ];
    return { away, due, pile, once, first: firstOn(prefs.first, today), did, missed, now, rings, isDone: (h: Habit) => once.get(h.id)?.done ?? has(h, today), days: (h: Habit) => done.get(h.id) ?? EMPTY_DAYS, settings };
  }, [settings, lists, done, whole, now, today, prefs]);
}
export type MyDay = NonNullable<ReturnType<typeof useMyDay>>;
