import { addDays, type Day } from "../dates";
import { db, logKey, type Habit } from "../db";
import { addHabit } from "../actions";
import { scheduleOf } from "../schedule";
import { habitStats, type HabitStats } from "../streaks";
import { rpc } from "./client";
import { later, meOf, peekDuo, refresh, showAtOnce } from "./store";
import type { HabitTwo } from "./types";

/**
 * Habits for two. Each keeps the habit on their own phone like any other, so its log, reminders and numbers
 * stay as they are. What the two share is its name and the days each of them did it.
 */
type Seat = 0 | 1;
export const mineIn = (t: HabitTwo, seat: Seat): string | null => (seat === 0 ? t.h0 : t.h1);
export const theirsIn = (t: HabitTwo, seat: Seat): string | null => (seat === 0 ? t.h1 : t.h0);
export const daysIn = (t: HabitTwo, seat: Seat): string[] => (seat === 0 ? t.d0 : t.d1);
export const otherSeat = (seat: Seat): Seat => (seat === 0 ? 1 : 0);
/** The shared one this habit of mine belongs to. */
export const twoOf = (twos: readonly HabitTwo[], habit: string, seat: Seat | undefined): HabitTwo | undefined => (seat === undefined ? undefined : twos.find((t) => mineIn(t, seat) === habit));
/** Asked of me, and not answered yet. */
export const askedOf = (twos: readonly HabitTwo[], seat: Seat | undefined): HabitTwo[] => (seat === undefined ? [] : twos.filter((t) => mineIn(t, seat) === null));

/** How it goes for the two of them: a day counts once both did it. */
export function twoStats(t: HabitTwo, mine: ReadonlySet<Day>, theirs: ReadonlySet<Day>, today: Day): HabitStats & { days: Set<Day> } {
  const days = new Set([...mine].filter((d) => theirs.has(d)));
  const start = [...days, today].reduce((a, b) => (a < b ? a : b));
  return { ...habitStats(days, start, today, { ...t.plan }), days };
}

/** Days on which both did the same one, over everything they share. */
export const bothDays = (twos: readonly HabitTwo[]): number => new Set(twos.flatMap((t) => { const b = new Set(t.d1); return t.d0.filter((d) => b.has(d)); })).size;

/** The last four hundred, in order: what the server keeps. */
const tidy = (days: Iterable<Day>, today: Day): Day[] => [...new Set(days)].filter((d) => d <= today).sort().slice(-400);
const doneDays = async (habit: string): Promise<Day[]> => (await db.habitLogs.where("habitId").equals(habit).toArray()).filter((l) => l.done).map((l) => l.day);

/** Asks the other one to keep a habit of mine too. */
export async function shareHabit(h: Pick<Habit, "id" | "name" | "emoji" | "frequency" | "everyN" | "days" | "startDay">, title: string, today: Day): Promise<void> {
  const s = peekDuo(), seat = meOf(s)?.seat;
  if (seat === undefined || twoOf(s.twos, h.id, seat)) return;
  const id = crypto.randomUUID(), { frequency, everyN, days } = scheduleOf(h as Habit), done = tidy(await doneDays(h.id), today), plan = { frequency, everyN, days };
  const row: HabitTwo = { id, title, art: h.emoji, plan, made_by: seat, h0: seat === 0 ? h.id : null, h1: seat === 1 ? h.id : null, d0: seat === 0 ? done : [], d1: seat === 1 ? done : [], created_at: new Date().toISOString() };
  await later("habit_new", { p_id: id, p_title: title, p_art: h.emoji, p_plan: plan, p_mine: h.id, p_days: done }, ["twos"], { twos: [...s.twos, row] });
}

/** Keeps it from now on. On a new phone it brings back the days this one doesn't know. */
export async function joinTwo(t: HabitTwo, today: Day): Promise<string | null> {
  const seat = meOf(peekDuo())?.seat;
  if (seat === undefined) return null;
  const was = daysIn(t, seat);
  const h = await addHabit({ name: t.title, emoji: t.art, kind: "habit", frequency: t.plan.frequency, everyN: t.plan.everyN, days: t.plan.days }, was[0] && was[0] < today ? was[0] : today);
  const now = new Date().toISOString();
  await db.habitLogs.bulkPut(was.map((day) => ({ key: logKey(h.id, day), habitId: h.id, day, done: true, updatedAt: now, dirty: 1 as const })));
  const twos = peekDuo().twos.map((x) => (x.id === t.id ? { ...x, ...(seat === 0 ? { h0: h.id } : { h1: h.id }) } : x));
  await later("habit_join", { p_id: t.id, p_mine: h.id, p_days: was }, ["twos"], { twos });
  return h.id;
}
/** It ends for both. Each still has the habit, and their own days. */
export const dropTwo = (t: Pick<HabitTwo, "id">): Promise<void> => later("habit_drop", { p_id: t.id }, ["twos"], { twos: peekDuo().twos.filter((x) => x.id !== t.id) });

let telling = false;
/** Tells the other phone which days I did, whenever that isn't what it knows. */
export async function tellTwos(today: Day): Promise<void> {
  const s = peekDuo(), seat = meOf(s)?.seat;
  if (telling || s.phase !== "paired" || !s.online || seat === undefined) return;
  telling = true;
  try {
    for (const t of s.twos) {
      const id = mineIn(t, seat);
      if (!id || !(await db.habits.get(id))) continue;
      const days = tidy(await doneDays(id), today), known = daysIn(t, seat);
      // A phone that has just been set up again knows the habit before it knows its days.
      if (days.join() === known.join() || (!days.length && known.length > 2)) continue;
      await rpc("habit_days", { p_id: t.id, p_days: days });
      showAtOnce({ twos: peekDuo().twos.map((x) => (x.id === t.id ? { ...x, ...(seat === 0 ? { d0: days } : { d1: days }) } : x)) });
    }
  } catch {
    refresh(["twos"]); // it may be gone, or there's no signal: what the server says counts
  } finally {
    telling = false;
  }
}

/** Both halves of the last days, for a small row of them. */
export const lastDays = (today: Day, n = 7): Day[] => Array.from({ length: n }, (_, i) => addDays(today, i - n + 1));
