import { updateHabit } from "../actions";
import { addDays, daysBetween, localDay, todayIn, type Day } from "../dates";
import { db, logKey, type Habit } from "../db";
import { displayName } from "../i18n";
import { walk } from "../run";
import { isDue, scheduleOf, type Schedule } from "../schedule";
import { later, meOf, peekDuo, themOf, type State } from "./store";
import type { HabitDay, SharedHabit } from "./types";

/**
 * A habit for the two of them. On each phone it is an ordinary habit, ticked anywhere a habit can be ticked;
 * this only carries my ticks over and brings theirs back. A day is whole when both halves are in.
 */
export const live = (h: SharedHabit) => !!h.yes_at && !h.gone_at;
export const sharedNow = (s: Pick<State, "phase" | "shared">): SharedHabit[] => (s.phase === "paired" ? s.shared.filter(live) : []);
/** What they asked and I haven't answered. */
export const askedOf = (s: State): SharedHabit[] => { const me = meOf(s)?.seat; return s.phase === "paired" && me !== undefined ? s.shared.filter((h) => !h.yes_at && !h.gone_at && h.asked_by !== me) : []; };
/** What I asked and they haven't answered. */
export const waitingFor = (s: State, id: string): boolean => s.phase === "paired" && s.shared.some((h) => h.id === id && !h.yes_at && !h.gone_at && h.asked_by === meOf(s)?.seat);

export type Half = "none" | "mine" | "theirs" | "both";
export type Halves = { mine: ReadonlySet<Day>; theirs: ReadonlySet<Day> };
export function halvesOf(rows: readonly HabitDay[], id: string, seat: 0 | 1): Halves {
  const mine = new Set<Day>(), theirs = new Set<Day>();
  for (const r of rows) if (r.habit_id === id) (r.seat === seat ? mine : theirs).add(r.day);
  return { mine, theirs };
}
export const halfOn = (h: Halves, d: Day): Half => (h.mine.has(d) ? (h.theirs.has(d) ? "both" : "mine") : h.theirs.has(d) ? "theirs" : "none");

/** Days on which both did the same one, over everything they share or shared. */
export function bothDays(rows: readonly HabitDay[]): number {
  const seats = new Map<string, number>(), days = new Set<Day>();
  for (const r of rows) {
    const key = `${r.habit_id} ${r.day}`, seen = (seats.get(key) ?? 0) | (1 << r.seat);
    seats.set(key, seen);
    if (seen === 3) days.add(r.day);
  }
  return days.size;
}

/** The plan as the phone's own schedule. */
export const planOf = (h: Pick<SharedHabit, "plan" | "start">): Schedule => scheduleOf({ frequency: h.plan.frequency, everyN: h.plan.everyN, days: h.plan.days, startDay: h.start } as Habit);
/** Whole days in a row up to today, one missed day in seven forgiven as for any habit. Today only counts once it is whole. */
export function runOfTwo(h: Halves, plan: Schedule, today: Day): number {
  const first = [...h.mine, ...h.theirs].reduce((a, d) => (d < a ? d : a), plan.startDay), from = first < addDays(today, -400) ? addDays(today, -400) : first;
  const days: { day: Day; on: boolean }[] = [];
  for (let d = from; d <= today; d = addDays(d, 1)) { const on = halfOn(h, d) === "both"; if (isDue({ ...plan, startDay: plan.frequency === "interval" ? plan.startDay : from }, d) && (on || d < today)) days.push({ day: d, on }); }
  return walk(days).current;
}

const theirWord = (s: State, name: string) => displayName(name, themOf(s)?.lang ?? "en");
export async function askHabit(h: Habit, today: Day): Promise<void> {
  const s = peekDuo(), seat = meOf(s)?.seat ?? 0;
  const plan = { frequency: h.frequency ?? "daily", everyN: h.everyN ?? 1, days: h.days ?? "0123456" };
  // Every few days counts from a day, so both have to start on the same one.
  const start = plan.frequency === "interval" ? nextDue(h, today) : today;
  const row: SharedHabit = { id: h.id, name: h.name, emoji: h.emoji, plan, start, asked_by: seat, yes_at: null, gone_at: null, at: new Date().toISOString() };
  await later("habit_ask", { p_id: h.id, p_name: h.name, p_emoji: h.emoji, p_plan: plan, p_start: start, p_say: theirWord(s, h.name) }, ["shared"], { shared: [...s.shared.filter((x) => x.id !== h.id), row] });
}
/** The first day from today that it falls on, kept within the day either side the server allows. */
function nextDue(h: Habit, today: Day): Day {
  const s = scheduleOf(h);
  return isDue(s, today) ? today : isDue(s, addDays(today, 1)) ? addDays(today, 1) : today;
}
export async function answerHabit(h: SharedHabit, yes: boolean, today: Day): Promise<void> {
  const now = new Date().toISOString();
  if (yes) await bringHabit(h, today);
  await later("habit_answer", { p_id: h.id, p_yes: yes, p_say: yes ? theirWord(peekDuo(), h.name) : null }, ["shared"], { shared: peekDuo().shared.map((x) => (x.id === h.id ? { ...x, ...(yes ? { yes_at: now } : { gone_at: now }) } : x)) });
}
export async function endShared(id: string): Promise<void> {
  const now = new Date().toISOString();
  await later("habit_end", { p_id: id }, ["shared"], { shared: peekDuo().shared.map((x) => (x.id === id ? { ...x, gone_at: now } : x)) });
}

/** Puts a shared habit among this phone's own, once. */
async function bringHabit(h: SharedHabit, today: Day): Promise<void> {
  const known = await db.habits.get(h.id);
  if (known) { if (known.archived) await updateHabit(h.id, { archived: false }); return; }
  const order = (await db.habits.where("kind").equals("habit").toArray()).reduce((m, x) => Math.max(m, x.sortOrder + 1), 0);
  await db.habits.put({ id: h.id, name: h.name, emoji: h.emoji, kind: "habit", sortOrder: order, startDay: h.plan.frequency === "interval" ? h.start : today, archived: false, remindAt: null, frequency: h.plan.frequency, everyN: h.plan.everyN, days: h.plan.days || "0123456", updatedAt: new Date().toISOString(), dirty: 1 });
}

/** How far back a tick still travels. */
const BACK = 14;
export type Send = { day: Day; on: boolean };
/** My ticks here against the ones they can see: only what differs. A day this phone knows nothing about is left as it is. */
export function toSend(logs: readonly { day: Day; done: boolean }[], there: ReadonlySet<Day>, from: Day, today: Day): Send[] {
  return logs.filter((l) => l.day >= from && l.day <= today && l.done !== there.has(l.day)).map((l) => ({ day: l.day, on: l.done })).sort((a, b) => a.day.localeCompare(b.day));
}

let busy = false, again = false;
/** Keeps the two sides of every shared habit the same. Called whenever a tick or the shared rows change. */
export async function keepShared(today: Day = todayIn()): Promise<void> {
  if (busy) { again = true; return; }
  busy = true;
  try {
    const s = peekDuo(), seat = meOf(s)?.seat;
    if (s.phase !== "paired" || seat === undefined) return;
    for (const h of sharedNow(s)) {
      let mine = await db.habits.get(h.id);
      const { mine: there } = halvesOf(s.halves, h.id, seat);
      if (!mine) {
        // A phone that is new to it: the habit and the days that were mine come over.
        await bringHabit(h, today);
        const at = new Date().toISOString();
        await db.habitLogs.bulkPut([...there].map((day) => ({ key: logKey(h.id, day), habitId: h.id, day, done: true, updatedAt: at, dirty: 1 as const })));
        mine = await db.habits.get(h.id);
      }
      if (mine?.archived) { await endShared(h.id); continue; }
      const agreed = localDay(h.yes_at ?? h.at), from = daysBetween(agreed, today) > BACK ? addDays(today, -BACK) : agreed;
      const logs = await db.habitLogs.where("habitId").equals(h.id).toArray();
      for (const x of toSend(logs, there, from < agreed ? agreed : from, today)) {
        const now = peekDuo().halves.filter((r) => !(r.habit_id === h.id && r.seat === seat && r.day === x.day));
        await later("habit_tick", { p_id: h.id, p_day: x.day, p_on: x.on, p_say: x.on && x.day === today ? theirWord(s, h.name) : null }, ["halves"], { halves: x.on ? [{ habit_id: h.id, day: x.day, seat }, ...now] : now });
      }
    }
  } finally {
    busy = false;
    if (again) { again = false; void keepShared(today); }
  }
}
