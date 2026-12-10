import type { Habit } from "./db";
import { addDays, daysBetween, weekday, type Day } from "./dates";
import { DAY_KEYS, t, type Lang } from "./i18n";

export interface Schedule {
  startDay: Day;
  frequency: "daily" | "interval" | "days";
  everyN: number;
  days: string;
  remindAt: string | null;
}

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Old habits have no schedule. They are every day, with no ping. */
export function scheduleOf(h: Habit): Schedule {
  const frequency = h.frequency === "interval" || h.frequency === "days" ? h.frequency : "daily";
  const everyN = Number.isFinite(h.everyN) ? Math.min(30, Math.max(1, Math.round(h.everyN!))) : 1;
  const days = typeof h.days === "string" && /^[0-6]{0,7}$/.test(h.days) ? [...new Set(h.days)].sort().join("") : "0123456";
  const remindAt = typeof h.remindAt === "string" && TIME.test(h.remindAt) ? h.remindAt : null;
  return { startDay: h.startDay, frequency, everyN, days, remindAt };
}

export function isDue(s: Schedule, day: Day): boolean {
  if (day < s.startDay) return false;
  if (s.frequency === "days") return s.days.includes(String(weekday(day)));
  const n = s.frequency === "interval" ? Math.max(1, s.everyN) : 1;
  return daysBetween(s.startDay, day) % n === 0;
}

export function previousDue(s: Schedule, day: Day): Day | null {
  for (let i = 1; i <= 400; i++) {
    const d = addDays(day, -i);
    if (d < s.startDay) return null;
    if (isDue(s, d)) return d;
  }
  return null;
}

export interface AgendaItem {
  id: string;
  emoji: string;
  name: string;
  time: string;
  done: boolean;
}

/** Due habits that have a time, earliest first. */
export function agenda(habits: Habit[], today: Day, isDone: (id: string) => boolean): AgendaItem[] {
  return habits
    .flatMap((h) => {
      const s = scheduleOf(h);
      if (!s.remindAt || !isDue(s, today)) return [];
      return [{ id: h.id, emoji: h.emoji, name: h.name, time: s.remindAt, done: isDone(h.id) }];
    })
    .sort((a, b) => a.time.localeCompare(b.time) || a.name.localeCompare(b.name));
}

/** Null when it is just every day with no time. The row stays quiet. */
export function formatSchedule(h: Habit, lang: Lang = "en"): string | null {
  const s = scheduleOf(h);
  const special = s.frequency === "days" || (s.frequency === "interval" && s.everyN > 1);
  if (!special && !s.remindAt) return null;
  let when: string;
  if (s.frequency === "days") {
    const picked = DAY_KEYS.filter((_, i) => s.days.includes(String(i))).map((key) => t(lang, key));
    when = picked.length ? picked.join(lang === "ar" ? "، " : ", ") : t(lang, "sched.none");
  } else if (s.frequency === "interval" && s.everyN === 2) when = t(lang, "sched.other");
  else if (s.frequency === "interval" && s.everyN > 1) when = t(lang, "sched.everyN", { n: s.everyN });
  else when = t(lang, "sched.every");
  return s.remindAt ? `${when} · ${s.remindAt}` : when;
}
