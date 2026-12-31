import { addDays, dayRange, todayIn, DEFAULT_TZ } from "../dates";
import { db } from "../db";
import { readImported } from "../healthImport";
import { isDue, scheduleOf } from "../schedule";
import { rpc } from "./client";
import { duelScore } from "./rules";
import { onPhotoCleanup, peekDuo, refresh } from "./store";
import type { DayData, ShareKey } from "./types";

/** One day's numbers as this phone knows them. */
export async function dayOf(day: string): Promise<DayData> {
  const [watch, sleep, water, mood, weight, sets, habits, logs, waist, stand, entries, settings] = await Promise.all([
    readImported(day).catch(() => null), db.sleep.get(day), db.water.get(day), db.moods.get(day), db.weights.get(day),
    db.sets.where("day").equals(day).count(), db.habits.toArray(), db.habitLogs.where("day").equals(day).toArray(),
    db.waists.get(day), db.stands.get(day), db.entries.where("day").equals(day).toArray(), db.settings.get("me"),
  ]);
  const out: DayData = {};
  if (watch?.steps) out.steps = Math.round(watch.steps);
  if (sleep?.hours) out.sleep = Math.round(sleep.hours * 60);
  if (water?.count) out.water = water.count;
  if (mood?.mood) out.mood = mood.mood;
  if (weight && !weight.deleted) out.weight = weight.weightKg;
  if (waist && !waist.deleted) out.waist = waist.cm;
  if (stand?.count) out.stand = stand.count;
  const live = entries.filter((e) => !e.deleted);
  const cups = live.filter((e) => e.kind === "drink").length;
  if (cups) out.drinks = cups;
  const energy = Number(live.find((e) => e.kind === "energy")?.data.level);
  if (energy) out.energy = energy;
  if (sets) out.workout = true;
  const due = habits.filter((h) => !h.archived && (h.kind === "habit" || settings?.supplementsEnabled) && h.startDay <= day && isDue(scheduleOf(h), day));
  const done = new Set(logs.filter((l) => l.done).map((l) => l.habitId));
  if (due.length && done.size) out.habits = Math.round((100 * due.filter((h) => done.has(h.id)).length) / due.length);
  return out;
}

/** Sharing starts with the day this phone first had something to share. What came before stays here. */
const SINCE = "life-share-since";
function since(today: string): string {
  try {
    const from = localStorage.getItem(SINCE);
    if (from && /^\d{4}-\d{2}-\d{2}$/.test(from)) return from;
    localStorage.setItem(SINCE, today);
  } catch {}
  return today;
}

const sent = new Map<string, string>();
export function clearShareSentCache(): void {
  sent.clear();
}
onPhotoCleanup((path) => {
  if (!path) sent.clear();
});
/** Sends today, and during a duel the days since it began, but only what is shared or counted. */
export async function shareNow(force = false, share?: Partial<Record<ShareKey, true>>): Promise<void> {
  const s = peekDuo();
  if (s.phase !== "paired" || !s.online) return;
  const on = share ?? s.members.find((m) => m.user_id === s.me)?.share ?? {};
  const duel = s.duels.find((d) => d.accepted_at && !d.closed_at);
  const tz = (await db.settings.get("me"))?.timezone ?? DEFAULT_TZ;
  const today = todayIn(tz);
  if (!Object.keys(on).length && !duel) return;
  const from = duel && duel.starts > addDays(today, -8) ? duel.starts : addDays(today, -1);
  const start = since(today);
  let changed = false;
  for (const day of dayRange(from > today ? today : from, today)) {
    const all = await dayOf(day);
    // The phone leaves out what isn't shared too, not only the server.
    const data = Object.fromEntries(Object.entries(all).filter(([k]) => (on[k as ShareKey] && day >= start) || duel?.metric === k));
    const key = JSON.stringify(data);
    if (!force && sent.get(day) === key) continue;
    await rpc("day_put", { p_day: day, p_data: data });
    sent.set(day, key);
    changed = true;
  }
  if (duel && duelScore(duel, s.duelDays, s.me, today).closable) {
    await rpc("duel_close", { p_id: duel.id });
    changed = true;
  }
  if (changed) refresh(["days", "duels", "duelDays", "posts"]);
}
