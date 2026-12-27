"use client";
import { toggleHabit } from "@/lib/actions";
import { burst } from "@/lib/burst";
import { celebrationFor } from "@/lib/celebrate";
import { tickTask } from "@/lib/tasks";
import { chime } from "@/lib/chime";
import type { Habit } from "@/lib/db";
import { vibrate } from "@/lib/haptics";
import { toast } from "@/lib/toast";
import type { Us } from "../useUs";
import { statsOf, type MyDay } from "./data";

/** One tap on a habit of today (or `targetDay` when back-logging yesterday), with the cheer it has earned. */
export function useTick(us: Us, day: MyDay | null, targetDay?: string) {
  return async (h: Habit, from: Element | null) => {
    if (!day) return;
    const d = (targetDay ?? us.today) as typeof us.today;
    const on = day.isDone(h);
    vibrate(on ? "off" : "done");
    if (!on) burst(from, us.myRole, 9);
    const once = day.once.get(h.id);
    if (once) return void (await tickTask(once));
    await toggleHabit(h.id, d);
    if (on || h.kind !== "habit") return;
    const mine = day.due.filter((x) => x.kind === "habit"), all = mine.every((x) => x.id === h.id || day.isDone(x));
    const run = statsOf(h, new Set(day.days(h)).add(d), d, day.settings).current;
    const c = celebrationFor(h, run, all, mine.length, us.lang);
    if (c) toast(c.emoji, c.text);
    if (all) chime();
  };
}
