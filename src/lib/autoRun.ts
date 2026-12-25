import { poke } from "./actions";
import { autoMet, type AutoFacts } from "./auto";
import { CALM_KINDS, calmDays } from "./calm";
import { addDays, type Day } from "./dates";
import { db, logKey, type Habit } from "./db";
import { getPrefs } from "./entries";
import { readImported } from "./healthImport";
import { isDue, scheduleOf } from "./schedule";

export async function factsOf(day: Day): Promise<AutoFacts> {
  const [w, s, st, set, watch, me, still, meals] = await Promise.all([db.water.get(day), db.sleep.get(day), db.stands.get(day), db.sets.where("day").equals(day).filter((x) => !x.deleted).first(), readImported(day), db.settings.get("me"), db.entries.where("kind").anyOf([...CALM_KINDS]).filter((e) => e.day === day && !e.deleted).toArray(), db.meals.where("day").equals(day).toArray()]);
  return { steps: watch.steps, water: w?.count ?? 0, waterGoal: w?.goal || me?.waterGoal || 8, sleep: s?.hours, workout: !!set, stand: st?.count ?? 0, standGoal: me?.standGoal || 8, calm: calmDays(still).get(day) ?? 0, meal: meals.some((m) => m.quality === "healthy") };
}

const markKey = (key: string) => `auto:${key}`;
/**
 * Ticks what has been reached, and takes its own tick back when the number falls again (a glass tapped
 * by mistake). A hand always wins: what was unticked by hand stays off, and what was ticked by hand stays on.
 * Yesterday and the day before are looked at too, because a watch tells its story late.
 */
export async function settleAuto(today: Day): Promise<Habit[]> {
  const auto = (await getPrefs()).auto;
  const ids = Object.keys(auto);
  if (!ids.length) return [];
  const habits = (await db.habits.bulkGet(ids)).filter((h): h is Habit => !!h && !h.archived);
  const ticked: Habit[] = [];
  let wrote = false;
  for (const day of [today, addDays(today, -1), addDays(today, -2)]) {
    const facts = await factsOf(day);
    for (const h of habits) {
      if (!isDue(scheduleOf(h), day)) continue;
      const met = autoMet(auto[h.id], facts), key = logKey(h.id, day);
      const did = await db.transaction("rw", db.habitLogs, db.meta, async () => {
        const [row, mark] = [await db.habitLogs.get(key), (await db.meta.get(markKey(key)))?.value];
        const put = async (done: boolean) => {
          await db.habitLogs.put({ key, habitId: h.id, day, done, updatedAt: new Date().toISOString(), dirty: 1 });
          await db.meta.put({ key: markKey(key), value: done ? "on" : "off" });
          return done ? "on" : "off";
        };
        if (met && (!row || (!row.done && mark === "off"))) return put(true);
        if (!met && row?.done && mark === "on") return put(false);
        return null;
      });
      if (did) wrote = true;
      if (did === "on" && day === today) ticked.push(h);
    }
  }
  if (wrote) poke();
  return ticked;
}
