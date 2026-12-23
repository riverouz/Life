import { addDays, type Day } from "./dates";
import { db } from "./db";

/** What sits at the foot of the log, in the order it has when nothing was used yet. */
export const REST = ["waist", "energy", "stand", "workout", "journal", "measures", "drinks2", "craving", "feast", "photos"] as const;
export type Rest = (typeof REST)[number];
export type Used = Record<Rest, number>;

/** On how many of the last four weeks' days each of them was noted. Read once as the log opens, so nothing moves under a finger. */
export async function usedLately(today: Day): Promise<Used> {
  const from = addDays(today, -28);
  const [waists, stands, sets, entries, photos] = await Promise.all([
    db.waists.where("day").aboveOrEqual(from).toArray(), db.stands.where("day").aboveOrEqual(from).toArray(),
    db.sets.where("day").aboveOrEqual(from).toArray(), db.entries.where("day").aboveOrEqual(from).toArray(), db.photos.where("day").aboveOrEqual(from).toArray(),
  ]);
  const days = (rows: { day: Day | null }[]) => new Set(rows.map((r) => r.day)).size;
  const live = entries.filter((e) => !e.deleted);
  const kind = (k: string) => days(live.filter((e) => e.kind === k));
  return {
    waist: days(waists.filter((x) => !x.deleted)), stand: days(stands.filter((x) => x.count > 0)), workout: days(sets.filter((x) => !x.deleted)),
    energy: kind("energy"), journal: kind("journal"), measures: kind("measure"), craving: kind("craving"), feast: kind("feast"),
    drinks2: days(live.filter((e) => e.kind === "drink" && !["tea", "coffee"].includes(String(e.data.type)))),
    photos: days(photos.filter((p) => p.kind !== "meal")),
  };
}

/** Most used first; what was never used keeps its usual place behind. */
export const byUse = (list: readonly Rest[], used: Used): Rest[] => [...list].sort((a, b) => used[b] - used[a] || REST.indexOf(a) - REST.indexOf(b));

/** A number noted on most days keeps its plus and minus open. The others wait as a small button. */
export const OFTEN = 10;
const NUMBERS: readonly Rest[] = ["waist", "energy", "stand"];
export const keptOpen = (id: Rest, used: Used): boolean => NUMBERS.includes(id) && used[id] >= OFTEN;

export type Size = "tile" | "mini" | "wide";
/**
 * Two columns with no holes: what's done is small and what isn't is a tile, and whoever is left
 * without a neighbour of its own size takes the whole row.
 */
export function spans(done: boolean[]): Size[] {
  const out: Size[] = [];
  for (let i = 0; i < done.length; ) {
    let n = i;
    while (n < done.length && done[n] === done[i]) n++;
    for (let k = i; k < n; k++) {
      const alone = k === n - 1 && (n - i) % 2 === 1;
      out.push(alone ? "wide" : done[i] ? "mini" : "tile");
    }
    i = n;
  }
  return out;
}

/** What was already noted when this day was opened: it starts out small. */
export async function notedOn(day: Day): Promise<ReadonlySet<string>> {
  const [water, sleep, mood, weight, ticks, settings] = await Promise.all([
    db.water.get(day), db.sleep.get(day), db.moods.get(day), db.weights.get(day), db.habitLogs.where("day").equals(day).toArray(), db.settings.get("me"),
  ]);
  const out = new Set(ticks.filter((t) => t.done).map((t) => t.habitId));
  if ((water?.count ?? 0) >= (settings?.waterGoal || 8)) out.add("water");
  if (sleep?.hours) out.add("sleep");
  if (mood?.mood) out.add("mood");
  if (weight && !weight.deleted) out.add("weight");
  return out;
}
