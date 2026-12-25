import type { Day } from "./dates";
import type { Entry, Mood } from "./db";
import { putEntry, removeEntry } from "./entries";

/** What a day's mood was about. Never among what the other one sees; like every entry it goes to the own backup. */
export const WHY_KIND = "why";
export const WHYS = [
  { id: "work", art: "💼" }, { id: "family", art: "🏡" }, { id: "us", art: "💛" }, { id: "wedding", art: "💍" }, { id: "sleep", art: "😴" }, { id: "health", art: "🌡️" },
  { id: "move", art: "👟" }, { id: "food", art: "🍽️" }, { id: "friends", art: "🎈" }, { id: "rest", art: "🛋️" }, { id: "money", art: "💳" }, { id: "news", art: "📰" },
] as const;
export type Why = (typeof WHYS)[number]["id"];
export const whyId = (day: Day) => `why|${day}`;
const isWhy = (x: unknown): x is Why => WHYS.some((w) => w.id === x);
export const whysOf = (e: Pick<Entry, "data" | "deleted"> | undefined): Why[] => (e && !e.deleted && Array.isArray(e.data.tags) ? [...new Set(e.data.tags.filter(isWhy))] : []);

/** Puts one in or takes it out again. A day with none left has no entry. */
export async function toggleWhy(day: Day, now: readonly Why[], id: Why): Promise<void> {
  const tags = now.includes(id) ? now.filter((x) => x !== id) : [...now, id];
  if (!tags.length) return removeEntry(whyId(day));
  await putEntry({ id: whyId(day), kind: WHY_KIND, day, data: { tags } });
}

/** Days with a reason noted before anything is told about them. */
export const WHY_FROM = 4;
export type Side = { id: Why; n: number }[];
/** What the good days (4 and 5) and the hard ones (1 and 2) were about, most often first. Null while there is too little. */
export function whySides(rows: readonly Entry[], moods: ReadonlyMap<Day, number>, from: Day, to: Day): { good: Side; hard: Side; days: number } | null {
  const good = new Map<Why, number>(), hard = new Map<Why, number>();
  let days = 0;
  for (const e of rows) {
    const mood = e.day && e.day >= from && e.day <= to ? moods.get(e.day) : undefined, tags = whysOf(e);
    if (mood === undefined || !tags.length) continue;
    days++;
    const side = mood >= 4 ? good : mood <= 2 ? hard : null;
    if (side) for (const t of tags) side.set(t, (side.get(t) ?? 0) + 1);
  }
  const rank = (m: Map<Why, number>): Side => [...m].map(([id, n]) => ({ id, n })).sort((a, b) => b.n - a.n || WHYS.findIndex((w) => w.id === a.id) - WHYS.findIndex((w) => w.id === b.id));
  return days < WHY_FROM || (!good.size && !hard.size) ? null : { good: rank(good), hard: rank(hard), days };
}
/** The order to offer them in: the ones this person uses first. */
export function whyOrder(rows: readonly Entry[]): Why[] {
  const n = new Map<Why, number>();
  for (const e of rows.slice(0, 60)) for (const t of whysOf(e)) n.set(t, (n.get(t) ?? 0) + 1);
  return WHYS.map((w) => w.id).sort((a, b) => (n.get(b) ?? 0) - (n.get(a) ?? 0));
}
/** A day this heavy gets the offer of a minute of breathing next to its face. */
export const heavy = (m: Mood | null | undefined) => m != null && m <= 2;
