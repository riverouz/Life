import { bedtimeFor, waterWindowOpen } from "./care";
import { addDays, zonedTime, type Day } from "./dates";
import type { Habit } from "./db";
import { displayName, t as tr, type Lang } from "./i18n";
import { shiftTime, type Prefs } from "./prefs";
import { isDue, scheduleOf } from "./schedule";

/** One reminder the phone keeps by itself (Android app, build 12 and newer). */
export interface NativeReminder {
  id: string;
  at: number;
  title: string;
  body: string;
  kind: "habit" | "water" | "checkin" | "plain";
  habitId?: string;
  day: Day;
  /** The label on its one button; empty for none. */
  button: string;
}

export interface NativeInput {
  today: Day;
  tz: string;
  lang: Lang;
  left: number;
  remindersOn: boolean;
  habits: Habit[];
  doneDays: Map<string, Set<Day>>;
  /** One-off things from "Clear your head" that have a time. */
  tasks?: { id: string; title: string; emoji: string; day: Day; time: string | null; done: boolean }[];
  prefs: Pick<Prefs, "quiet" | "travel" | "notify" | "bedtime" | "wake" | "weddingWake" | "timeline" | "screenOffMin" | "ramadan" | "iftar" | "suhoor">;
  now: number;
  /** Evenings already closed: their reminder has nothing left to say. */
  closed?: ReadonlySet<Day>;
}

const pad = (n: number) => String(n).padStart(2, "0");
const hhmm = (min: number) => `${pad(Math.floor(min / 60) % 24)}:${pad(min % 60)}`;

/** Today's and tomorrow's reminders, soonest first, at most 40, only those still ahead. */
export function nativeReminders(i: NativeInput): NativeReminder[] {
  const out: NativeReminder[] = [];
  const add = (r: NativeReminder) => {
    if (r.at > i.now + 5_000) out.push(r);
  };
  const quiet = i.prefs.quiet || i.prefs.travel;
  for (const day of [i.today, addDays(i.today, 1)]) {
    if (i.remindersOn) {
      for (const habit of i.habits) {
        const plan = scheduleOf(habit);
        if (!plan.remindAt || !isDue(plan, day) || i.doneDays.get(habit.id)?.has(day)) continue;
        add({
          id: `h-${habit.id}-${day}`,
          at: zonedTime(day, plan.remindAt, i.tz).getTime(),
          title: `${habit.emoji} ${displayName(habit.name, i.lang)}`.trim(),
          body: tr(i.lang, "rem.due"),
          kind: "habit",
          habitId: habit.id,
          day,
          button: tr(i.lang, "rem.doneBtn"),
        });
      }
    }
    if (i.remindersOn) {
      for (const task of i.tasks ?? []) {
        if (task.day !== day || !task.time || task.done) continue;
        add({ id: `t-${task.id}`, at: zonedTime(day, task.time, i.tz).getTime(), title: `${task.emoji} ${task.title}`.trim(), body: tr(i.lang, "rem.due"), kind: "habit", habitId: task.id, day, button: tr(i.lang, "rem.doneBtn") });
      }
    }
    if (quiet) continue;
    if (i.prefs.notify.water) {
      const every = Math.max(30, i.prefs.notify.waterEveryMin);
      for (let m = 9 * 60 + every; m < 24 * 60; m += every) {
        if (!waterWindowOpen(i.prefs, m)) continue;
        add({ id: `w-${day}-${m}`, at: zonedTime(day, hhmm(m), i.tz).getTime(), title: tr(i.lang, "ping.water"), body: tr(i.lang, "eve.waterBody"), kind: "water", day, button: tr(i.lang, "ping.waterBtn") });
      }
    }
    if (i.prefs.notify.checkin && !i.closed?.has(day)) {
      add({ id: `c-${day}`, at: zonedTime(day, i.prefs.notify.checkinAt, i.tz).getTime(), title: tr(i.lang, "eve.title"), body: tr(i.lang, "eve.pingBody"), kind: "checkin", day, button: "" });
    }
    if (i.prefs.notify.bedtime) {
      const bed = bedtimeFor(i.prefs, i.left);
      const away = shiftTime(bed, -i.prefs.screenOffMin);
      // A bedtime after midnight belongs to the night that starts on this day.
      const onDay = Number(away.slice(0, 2)) < 12 ? addDays(day, 1) : day;
      add({ id: `b-${day}`, at: zonedTime(onDay, away, i.tz).getTime(), title: tr(i.lang, "ping.phone"), body: tr(i.lang, "ping.phoneBody", { bed }), kind: "plain", day, button: "" });
    }
  }
  return out.sort((a, b) => a.at - b.at).slice(0, 40);
}
