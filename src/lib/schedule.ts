import { normalizeHabit, type Habit } from "./db";
import { addDays, daysBetween, weekday, type Day } from "./dates";

export interface Schedule {
  startDay: Day;
  frequency: Habit["frequency"];
  everyN: number;
  days: string;
  remindAt?: string | null;
}

const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function asSchedule(h: Habit): Schedule {
  const n = normalizeHabit(h);
  return { startDay: n.startDay, frequency: n.frequency, everyN: n.everyN, days: n.days, remindAt: n.remindAt };
}

/** True when this habit is supposed to be done on `day`. Days before it existed are never due. */
export function isDue(schedule: Schedule, day: Day): boolean {
  if (day < schedule.startDay) return false;
  if (schedule.frequency === "days") return schedule.days.includes(String(weekday(day)));
  const n = schedule.frequency === "interval" ? Math.max(1, schedule.everyN) : 1;
  return daysBetween(schedule.startDay, day) % n === 0;
}

/** The due day before `day`, or null if this habit had none yet. */
export function previousDue(schedule: Schedule, day: Day): Day | null {
  for (let i = 1; i <= 400; i++) {
    const d = addDays(day, -i);
    if (d < schedule.startDay) return null;
    if (isDue(schedule, d)) return d;
  }
  return null;
}

export function formatSchedule(schedule: Schedule): string {
  let when: string;
  if (schedule.frequency === "days") {
    const picked = DAY_NAMES.filter((_, i) => schedule.days.includes(String(i)));
    when = picked.length === 7 ? "Every day" : picked.length ? picked.join(", ") : "No days picked";
  } else if (schedule.frequency === "interval" && schedule.everyN === 2) {
    when = "Every other day";
  } else if (schedule.frequency === "interval" && schedule.everyN > 1) {
    when = `Every ${schedule.everyN} days`;
  } else {
    when = "Every day";
  }
  return schedule.remindAt ? `${when} · ${schedule.remindAt}` : when;
}
