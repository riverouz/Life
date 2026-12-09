"use client";

import { useEffect } from "react";
import { DEFAULT_TZ, zonedTime, type Day } from "@/lib/dates";
import type { Habit } from "@/lib/db";
import { useDoneDays, useHabits, useSettings, useToday } from "@/lib/hooks";
import { isDue } from "@/lib/schedule";

const CATCH_UP_MS = 20 * 60 * 1000;

/** Pings at each item's time. Falls back to a timer while Life is open. */
export function Reminders() {
  const today = useToday();
  const settings = useSettings();
  const lists = useHabits();
  const doneDays = useDoneDays();

  useEffect(() => {
    if (!today || !settings?.remindersEnabled || !lists || !doneDays) return;
    if (typeof Notification === "undefined" || Notification.permission !== "granted") return;

    const habits = [...lists.habits, ...(settings.supplementsEnabled ? lists.supplements : [])];
    const tz = settings.timezone || DEFAULT_TZ;
    const now = Date.now();
    let timer = 0;

    const due = habits.flatMap((habit) => {
      if (!habit.remindAt || !isDue(habit, today) || doneDays.get(habit.id)?.has(today)) return [];
      return [{ habit, when: zonedTime(today, habit.remindAt, tz) }];
    });

    for (const item of due) {
      const late = now - item.when.getTime();
      if (late >= 0 && late <= CATCH_UP_MS) void ping(item.habit, today);
    }

    const upcoming = due.filter((item) => item.when.getTime() > now).sort((a, b) => a.when.getTime() - b.when.getTime());
    const next = upcoming[0];
    if (next) {
      const wait = Math.min(next.when.getTime() - now, 2_147_000_000);
      timer = window.setTimeout(() => void ping(next.habit, today), wait);
    }
    void armTriggers(upcoming, today);

    return () => window.clearTimeout(timer);
  }, [today, settings, lists, doneDays]);

  return null;
}

async function ping(habit: Habit, day: Day) {
  const tag = `life-${habit.id}-${day}`;
  if (sessionStorage.getItem(tag)) return;
  sessionStorage.setItem(tag, "1");
  const title = `${habit.emoji} ${habit.name}`.trim();
  const body = "Due now.";
  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    if (reg) {
      await reg.showNotification(title, { body, tag });
      return;
    }
  } catch {
    // The page notification below is the fallback.
  }
  try {
    new Notification(title, { body, tag });
  } catch {
    // Permission can flip between the check and the call.
  }
}

async function armTriggers(upcoming: { habit: Habit; when: Date }[], day: Day) {
  const Trigger = (globalThis as { TimestampTrigger?: new (when: number) => unknown }).TimestampTrigger;
  if (!Trigger || !("serviceWorker" in navigator)) return;
  const reg = await navigator.serviceWorker.ready.catch(() => null);
  if (!reg) return;
  for (const item of upcoming.slice(0, 12)) {
    try {
      await reg.showNotification(`${item.habit.emoji} ${item.habit.name}`.trim(), {
        body: "Due now.",
        tag: `life-${item.habit.id}-${day}`,
        showTrigger: new Trigger(item.when.getTime()),
      } as NotificationOptions);
    } catch {
      return;
    }
  }
}
