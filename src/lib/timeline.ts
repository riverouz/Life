import { minutesOf, shiftTime } from "./prefs";
import type { Slot, TodoBase } from "./todo";

/**
 * Today laid out as the real day: every row sits at a clock time, grouped into
 * morning, afternoon, evening and night, with a "now" line and the next thing up.
 * Times come from what you set (wake, bedtime, gym, a habit's reminder); the rest
 * fall back to sensible defaults built around your wake and bed times.
 */
export type Period = "morning" | "afternoon" | "evening" | "night";
export const PERIODS: readonly Period[] = ["morning", "afternoon", "evening", "night"];

export interface DayClock {
  wake: string;
  bed: string;
  gym: string;
  /** Meals in a normal day: 1 to 3, or 0 when it varies. */
  mealsPerDay: number;
  /** Meals already logged or skipped today, so the row sits at the next one. */
  mealsDone: number;
  ramadan?: boolean;
  suhoor?: string;
  iftar?: string;
}

/** When the day's meals fall, from your wake time and how many you eat. */
export function mealTimes(c: Pick<DayClock, "wake" | "mealsPerDay" | "ramadan" | "suhoor" | "iftar">): string[] {
  if (c.ramadan) return [c.suhoor ?? "03:30", c.iftar ?? "18:00"];
  const breakfast = shiftTime(c.wake, 60);
  if (c.mealsPerDay === 1) return ["14:00"];
  if (c.mealsPerDay === 2) return ["13:00", "19:30"];
  if (c.mealsPerDay === 3) return [breakfast, "13:30", "20:00"];
  return ["13:30"];
}

/** A slot with no clock time of its own, placed around the day. */
function slotTime(part: Slot | undefined, c: DayClock, kind: "habit" | "supp"): string | null {
  if (part === "any") return null;
  if (part === "evening") return kind === "supp" ? shiftTime(c.bed, -60) : "20:00";
  if (part === "day") return kind === "supp" ? "13:30" : "13:00";
  return shiftTime(c.wake, kind === "supp" ? 30 : 60);
}

/** The clock time a row belongs at, or null for things done through the day (water, stands). */
export function timeOf(item: TodoBase, c: DayClock): string | null {
  switch (item.kind) {
    case "sleep":
      return c.wake;
    case "weight":
      return shiftTime(c.wake, 15);
    case "habit":
    case "supp":
      return item.time ?? slotTime(item.part, c, item.kind);
    case "workout":
      return c.gym;
    case "meals": {
      const times = mealTimes(c);
      return times[Math.min(Math.max(0, c.mealsDone), times.length - 1)];
    }
    case "mood":
      return earlier("21:00", shiftTime(c.bed, -90), c);
    case "note":
      return shiftTime(c.bed, -45);
    case "task":
      return item.time ?? null;
    case "water":
    case "stand":
      return null;
  }
}

/** Minutes since the day began, where the day begins two hours before you wake. */
export function dayMinute(time: string, wake: string): number {
  const start = minutesOf(wake) - 120;
  return (((minutesOf(time) - start) % 1440) + 1440) % 1440;
}

function earlier(a: string, b: string, c: DayClock) {
  return dayMinute(a, c.wake) <= dayMinute(b, c.wake) ? a : b;
}

/** Morning runs to noon, afternoon to five, evening to nine; night covers the rest. */
export function periodOf(time: string, wake: string): Period {
  const m = minutesOf(time);
  const w = minutesOf(wake) - 120;
  if (m >= Math.min(w, 300) && m < 720) return "morning";
  if (m >= 720 && m < 1020) return "afternoon";
  if (m >= 1020 && m < 1260) return "evening";
  return "night";
}

export interface Placed<T> {
  item: T;
  time: string;
  period: Period;
  past: boolean;
}

export interface DayPlan<T> {
  /** Water and stands: done a little at a time all day. */
  allDay: T[];
  /** Open rows in clock order. */
  rows: Placed<T>[];
  /** The first open row that is still ahead of now. */
  nextKey: string | null;
  /** Rows before this index are behind now; the "now" line sits here. */
  nowAt: number;
  /** The period the clock is in right now. */
  nowPeriod: Period;
}

/** Lays open rows out on the day's clock. `now` is "HH:MM". */
export function planDay<T extends TodoBase>(open: T[], c: DayClock, now: string): DayPlan<T> {
  const allDay: T[] = [];
  const timed: { item: T; time: string; at: number; i: number }[] = [];
  open.forEach((item, i) => {
    const time = timeOf(item, c);
    if (time == null) allDay.push(item);
    else timed.push({ item, time, at: dayMinute(time, c.wake), i });
  });
  timed.sort((a, b) => a.at - b.at || a.i - b.i);
  const nowAt = dayMinute(now, c.wake);
  const rows = timed.map((r) => ({ item: r.item, time: r.time, period: periodOf(r.time, c.wake), past: r.at < nowAt }));
  const cut = rows.findIndex((r) => !r.past);
  const at = cut === -1 ? rows.length : cut;
  return { allDay, rows, nextKey: rows[at]?.item.key ?? null, nowAt: at, nowPeriod: periodOf(now, c.wake) };
}

/**
 * The one thing the top of Today points at: the next timed row still open from now on,
 * or, when every timed row is behind you, the earliest one still open (marked late).
 * All-day counts like water never show here, since the list keeps them on top already.
 */
export function nextUp<T extends TodoBase>(items: readonly T[], c: DayClock, now: string): { item: T; time: string; late: boolean } | null {
  const plan = planDay(items.filter((i) => !i.done), c, now);
  const ahead = plan.rows[plan.nowAt];
  if (ahead) return { item: ahead.item, time: ahead.time, late: false };
  const behind = plan.rows[0];
  // In the small hours before you wake, the new day hasn't started yet, so nothing is late.
  const early = minutesOf(now) < minutesOf(c.wake);
  return behind ? { item: behind.item, time: behind.time, late: !early } : null;
}
