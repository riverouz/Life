"use client";

import { useEffect } from "react";
import { addDays, DEFAULT_TZ, zonedTime, type Day } from "@/lib/dates";
import type { Habit } from "@/lib/db";
import { useDoneDays, useEntries, useHabits, usePrefs, useSettings, useToday } from "@/lib/hooks";
import { TASK_KIND, tasksOf } from "@/lib/brainDump";
import { db } from "@/lib/db";
import { daysBetween } from "@/lib/dates";
import { bedtimeFor, nowMinIn, waterWindowOpen, windDown } from "@/lib/care";
import { EVENING_KIND } from "@/lib/evening";
import { savePushSubscription } from "@/lib/push";
import { standDue } from "@/lib/stand";
import { waterBehind } from "@/lib/waterGoal";
import { minutesOf } from "@/lib/prefs";
import { nativeReminders, openReminders, type NativeInput, type NativeReminder } from "@/lib/nativeReminders";
import { isDue, scheduleOf } from "@/lib/schedule";
import { displayName, getStoredLang, t as tr } from "@/lib/i18n";
import { useI18n } from "@/lib/useI18n";

const CATCH_UP_MS = 20 * 60 * 1000;
const AHEAD_DAYS = 7;

/** Pings at each habit's time, on the days it is due. Also arms a closed-app ping where the phone allows it. */
export function Reminders() {
  const { t } = useI18n();
  const today = useToday();
  const settings = useSettings();
  const lists = useHabits();
  const doneDays = useDoneDays();
  const prefs = usePrefs();
  const evenings = useEntries(EVENING_KIND);

  useEffect(() => {
    if (!today || !settings?.remindersEnabled || !lists || !doneDays) return;
    if (typeof Notification === "undefined" || Notification.permission !== "granted") return;

    const tz = settings.timezone || DEFAULT_TZ;
    const habits = [...lists.habits, ...(settings.supplementsEnabled ? lists.supplements : [])];
    const now = Date.now();
    const due = habits.flatMap((habit) => {
      const whenAt = scheduleOf(habit).remindAt;
      if (!whenAt || !isDue(scheduleOf(habit), today) || doneDays.get(habit.id)?.has(today)) return [];
      return [{ habit, when: zonedTime(today, whenAt, tz) }];
    });

    for (const item of due) {
      const late = now - item.when.getTime();
      if (late >= 0 && late <= CATCH_UP_MS) void ping(item.habit, today);
    }

    const next = due.filter((item) => item.when.getTime() > now).sort((a, b) => a.when.getTime() - b.when.getTime())[0];
    const timer = next ? window.setTimeout(() => void ping(next.habit, today), Math.min(next.when.getTime() - now, 2_147_000_000)) : 0;
    void armAhead(habits, tz, today, doneDays);
    void savePushSubscription().catch(() => {});
    return () => window.clearTimeout(timer);
  }, [today, settings, lists, doneDays]);

  useEffect(() => {
    const every = settings?.standEveryMin ?? 0;
    if (!every || typeof Notification === "undefined" || Notification.permission !== "granted") return;
    try {
      if (!sessionStorage.getItem("life-stand")) sessionStorage.setItem("life-stand", String(Date.now()));
    } catch {
      return;
    }
    const id = window.setInterval(() => {
      let last = 0;
      try {
        last = Number(sessionStorage.getItem("life-stand") || 0);
      } catch {
        return;
      }
      if (!standDue(last, Date.now(), every)) return;
      try {
        sessionStorage.setItem("life-stand", String(Date.now()));
      } catch {
        return;
      }
      void notify(t("standPing.title"), t("standPing.body"), "life-stand");
    }, 30_000);
    return () => window.clearInterval(id);
  }, [settings?.standEveryMin, t]);

  // Water every N minutes in the daytime while short of the goal; phone-away before bed.
  useEffect(() => {
    if (!today || !settings || typeof Notification === "undefined" || Notification.permission !== "granted") return;
    const tz = settings.timezone || DEFAULT_TZ;
    const left = daysBetween(today, settings.weddingDate);
    const id = window.setInterval(() => {
      const now = nowMinIn(tz);
      const once = (tag: string) => {
        try {
          if (localStorage.getItem(tag)) return false;
          localStorage.setItem(tag, "1");
          return true;
        } catch {
          return false;
        }
      };
      if (prefs.notify.bedtime && !prefs.quiet) {
        const w = windDown(prefs, left, now);
        if (w.untilPhone <= 0 && w.untilPhone > -15 && once(`life-phone-${today}`)) {
          void notify(t("ping.phone"), t("ping.phoneBody", { bed: bedtimeFor(prefs, left) }), "life-phone");
        }
      }
      // The evening check-in, once a night at its time, and only while something's left to log.
      if (prefs.notify.checkin && !prefs.quiet && !prefs.travel) {
        const at = minutesOf(prefs.notify.checkinAt);
        if (now >= at && now < at + 20 && !evenings?.some((e) => e.day === today) && once(`life-checkin-${today}`)) {
          void notify(t("eve.title"), t("eve.pingBody"), "life-checkin", { data: { open: "checkin", day: today } });
        }
      }
      if (prefs.notify.water && !prefs.quiet && waterWindowOpen(prefs, now)) {
        const slot = Math.floor(now / prefs.notify.waterEveryMin);
        const tag = `life-water-${today}-${slot}`;
        void db.water.get(today).then((w) => {
          const count = w?.count ?? 0;
          // Only when behind an even pace for the day, so a good morning earns some quiet.
          const short = prefs.ramadan ? count < settings.waterGoal : waterBehind(count, settings.waterGoal, Math.floor(now / 60)) > 0;
          if (short && once(tag))
            void notify(t("ping.water"), t("ping.waterBody", { n: count, goal: settings.waterGoal }), "life-water", {
              actions: [{ action: "water", title: t("ping.waterBtn") }],
              data: { day: today },
            });
        });
      }
    }, 60_000);
    return () => window.clearInterval(id);
  }, [today, settings, prefs, evenings, t]);

  // In the Android app (build 12+), the phone keeps the reminders itself, with their buttons.
  const { lang } = useI18n();
  const taskRows = useEntries(TASK_KIND);
  useEffect(() => {
    const p = nativePlugin();
    // Every list has to be read first: what isn't in `open` is dropped from what was put off.
    if (!p || !today || !settings || !lists || !doneDays || !evenings || !taskRows) return;
    const habits = [...lists.habits, ...(settings.supplementsEnabled && prefs.notify.supplements ? lists.supplements : [])];
    const input: NativeInput = {
      today,
      tz: settings.timezone || DEFAULT_TZ,
      lang,
      left: daysBetween(today, settings.weddingDate),
      remindersOn: settings.remindersEnabled !== false,
      habits,
      doneDays,
      tasks: tasksOf(taskRows),
      prefs,
      closed: new Set(evenings.flatMap((e) => (e.day ? [e.day] : []))),
      now: Date.now(),
    };
    const items = nativeReminders(input);
    const open = openReminders(input);
    const key = JSON.stringify([items, open]);
    if (key === lastNative) return;
    lastNative = key;
    void p.schedule({ items, open }).catch(() => {
      lastNative = "";
    });
    // Ask once for permission to show them (Android 13+). Never again after a no.
    try {
      if (items.length && !localStorage.getItem("life-notify-asked")) {
        localStorage.setItem("life-notify-asked", "1");
        void p.askNotify().catch(() => {});
      }
    } catch {}
  }, [today, settings, lists, doneDays, prefs, lang, taskRows, evenings]);

  return null;
}

let lastNative = "";
type NativePlugin = { schedule(d: { items: NativeReminder[]; open: string[] }): Promise<void>; askNotify(): Promise<{ state: string }> };
function nativePlugin(): NativePlugin | null {
  const cap = (window as unknown as {
    Capacitor?: { isNativePlatform?: () => boolean; isPluginAvailable?: (n: string) => boolean; Plugins?: Record<string, unknown> };
  }).Capacitor;
  if (!cap?.isNativePlatform?.() || !cap.isPluginAvailable?.("LifeWidget")) return null;
  const p = cap.Plugins?.LifeWidget as Partial<NativePlugin> | undefined;
  return p?.schedule && p.askNotify ? (p as NativePlugin) : null;
}

async function armAhead(
  habits: Habit[],
  tz: string,
  today: Day,
  doneDays: Map<string, Set<Day>>,
) {
  const Trigger = (globalThis as { TimestampTrigger?: new (when: number) => unknown }).TimestampTrigger;
  if (!Trigger || !navigator.serviceWorker) return;
  const reg = await navigator.serviceWorker.getRegistration();
  if (!reg) return;
  const jobs: { habit: Habit; day: Day; when: Date }[] = [];
  for (let i = 0; i < AHEAD_DAYS; i++) {
    const day = addDays(today, i);
    for (const habit of habits) {
      const plan = scheduleOf(habit);
      if (!plan.remindAt || !isDue(plan, day)) continue;
      if (doneDays.get(habit.id)?.has(day)) continue;
      const when = zonedTime(day, plan.remindAt, tz);
      if (when.getTime() <= Date.now() + 5_000) continue;
      jobs.push({ habit, day, when });
    }
  }
  for (const job of jobs.slice(0, 24)) {
    try {
      await reg.showNotification(`${job.habit.emoji} ${displayName(job.habit.name, getStoredLang())}`.trim(), {
        body: tr(getStoredLang(), "rem.due"),
        tag: `life-${job.habit.id}-${job.day}`,
        showTrigger: new Trigger(job.when.getTime()),
        ...habitButtons(job.habit.id, job.day),
      } as NotificationOptions);
    } catch {
      return;
    }
  }
}

/** "Done" on a habit reminder marks it without opening Life. */
function habitButtons(habitId: string, day: Day) {
  return { actions: [{ action: "done", title: tr(getStoredLang(), "rem.doneBtn") }], data: { habitId, day } };
}

async function notify(title: string, body: string, tag: string, extra: Record<string, unknown> = {}) {
  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    if (reg) {
      await reg.showNotification(title, { body, tag, ...extra } as NotificationOptions);
      return;
    }
  } catch {
    // Fall through to the page notification.
  }
  try {
    new Notification(title, { body, tag });
  } catch {
    // Permission can change between the check and the call.
  }
}

async function ping(habit: Habit, day: Day) {
  const tag = `life-${habit.id}-${day}`;
  try {
    if (sessionStorage.getItem(tag)) return;
    sessionStorage.setItem(tag, "1");
  } catch {
    return;
  }
  const title = `${habit.emoji} ${displayName(habit.name, getStoredLang())}`.trim();
  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    if (reg) {
      await reg.showNotification(title, { body: tr(getStoredLang(), "rem.due"), tag, ...habitButtons(habit.id, day) } as NotificationOptions);
      return;
    }
  } catch {
    // Fall through to the page notification.
  }
  try {
    new Notification(title, { body: tr(getStoredLang(), "rem.due"), tag });
  } catch {
    // Permission can change between the check and the call.
  }
}
