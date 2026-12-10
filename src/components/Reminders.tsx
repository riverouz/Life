"use client";

import { useEffect } from "react";
import { DEFAULT_TZ, zonedTime, type Day } from "@/lib/dates";
import type { Habit } from "@/lib/db";
import { useDoneDays, useHabits, useSettings, useToday } from "@/lib/hooks";
import { isDue, scheduleOf } from "@/lib/schedule";

const CATCH_UP_MS = 20 * 60 * 1000;

/** Pings at each habit's time, on the days it is due. */
export function Reminders() {
  const today = useToday();
  const settings = useSettings();
  const lists = useHabits();
  const doneDays = useDoneDays();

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
    return () => window.clearTimeout(timer);
  }, [today, settings, lists, doneDays]);

  return null;
}

async function ping(habit: Habit, day: Day) {
  const tag = `life-${habit.id}-${day}`;
  try {
    if (sessionStorage.getItem(tag)) return;
    sessionStorage.setItem(tag, "1");
  } catch {
    return;
  }
  const title = `${habit.emoji} ${habit.name}`.trim();
  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    if (reg) {
      await reg.showNotification(title, { body: "Due now.", tag });
      return;
    }
  } catch {
    // Fall through to the page notification.
  }
  try {
    new Notification(title, { body: "Due now.", tag });
  } catch {
    // Permission can change between the check and the call.
  }
}
