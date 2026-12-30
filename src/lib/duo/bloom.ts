import { addDays, DEFAULT_TZ, todayIn, type Day } from "../dates";
import { db } from "../db";
import { BEDTIME_HABIT, readImported, WAKE_HABIT, WALK_HABIT } from "../healthImport";
import { rpc } from "./client";
import { mealNameId } from "../meals";
import { peekDuo, refresh } from "./store";
import type { MealSlot } from "./types";

const BY_HAND = new Set(["drink", "energy", "mealName", "mealSkip", "measure", "craving", "feast", "journal"]);
/** Whether this person logged something that day. What the watch filled in by itself doesn't count. */
export async function loggedByHand(day: Day): Promise<boolean> {
  const [watch, water, mood, weight, waist, sleep, sets, entries, photos, meals, logs] = await Promise.all([
    readImported(day), db.water.get(day), db.moods.get(day), db.weights.get(day), db.waists.get(day), db.sleep.get(day),
    db.sets.where("day").equals(day).toArray(), db.entries.where("day").equals(day).toArray(), db.photos.where("day").equals(day).toArray(),
    db.meals.where("day").equals(day).toArray(), db.habitLogs.where("day").equals(day).toArray(),
  ]);
  if (water?.count || mood?.mood || (waist && !waist.deleted)) return true;
  if (weight && !weight.deleted && weight.weightKg !== watch.weight) return true;
  if (sleep?.hours && sleep.hours !== watch.sleep) return true;
  if (sets.some((s) => !s.deleted) || meals.some((m) => m.quality)) return true;
  if (photos.some((p) => p.kind === "meal") || entries.some((e) => !e.deleted && BY_HAND.has(e.kind))) return true;
  const done = logs.filter((l) => l.done);
  if (!done.length) return false;
  if (!Object.keys(watch).length) return true;
  const names = new Map((await db.habits.toArray()).map((h) => [h.id, h.name]));
  return done.some((l) => {
    const name = names.get(l.habitId) ?? "";
    return !WAKE_HABIT.test(name) && !BEDTIME_HABIT.test(name) && !WALK_HABIT.test(name);
  });
}

const KEY = "life-duo-bloom";
/** The days this phone has already told the server about. */
export function toldDays(): Day[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "[]") as Day[];
  } catch {
    return [];
  }
}
export const BLOOM_EVENT = "life-bloom";
let busy = false;
/** Says "I logged that day" for today and the two days before, once each. Never what was logged. */
export async function tellBlooms(): Promise<void> {
  const s = peekDuo();
  if (busy || s.phase !== "paired" || !s.couple) return;
  busy = true;
  try {
    const today = todayIn((await db.settings.get("me"))?.timezone ?? DEFAULT_TZ);
    for (const day of [today, addDays(today, -1), addDays(today, -2)]) {
      const mark = `${s.couple.id.slice(0, 8)}:${day}`;
      if (toldDays().includes(mark) || !(await loggedByHand(day))) continue;
      await rpc("bloom", { p_day: day });
      try {
        localStorage.setItem(KEY, JSON.stringify([mark, ...toldDays()].slice(0, 12)));
      } catch {}
      window.dispatchEvent(new Event(BLOOM_EVENT));
      refresh(["blooms"], 0);
    }
  } catch {
    // No signal: the next entry or the next open says it.
  } finally {
    busy = false;
  }
}

const DISH = "life-duo-dish";
/** The name I gave a meal goes with the plate I put in, as long as they may see my meals. They read it when they can see the photo. */
export async function tellDishes(): Promise<void> {
  const s = peekDuo();
  if (s.phase !== "paired" || !s.members.find((m) => m.user_id === s.me)?.share.food) return;
  const since = addDays(todayIn((await db.settings.get("me"))?.timezone ?? DEFAULT_TZ), -3);
  let sent: Record<string, string> = {};
  try {
    sent = JSON.parse(localStorage.getItem(DISH) ?? "{}") as Record<string, string>;
  } catch {}
  let moved = false;
  for (const r of s.reveals) {
    if (r.kind !== "meal" || r.slot === "snack" || r.day < since) continue;
    const part = s.parts.find((p) => p.reveal_id === r.id && p.user_id === s.me);
    if (!part) continue;
    const row = await db.entries.get(mealNameId(r.day, r.slot as Exclude<MealSlot, "snack">));
    const name = row && !row.deleted ? String(row.data.name ?? "").trim().slice(0, 60) : "";
    if (name === (sent[r.id] ?? part.body ?? "")) continue;
    try {
      await rpc("dish", { p_reveal: r.id, p_name: name || null });
      sent = { ...Object.fromEntries(Object.entries(sent).slice(-20)), [r.id]: name };
      moved = true;
    } catch {
      break; // No signal: the next entry says it.
    }
  }
  if (!moved) return;
  try {
    localStorage.setItem(DISH, JSON.stringify(sent));
  } catch {}
  refresh(["parts", "blooms"], 0);
}
