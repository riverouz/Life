/**
 * Today as one to-do list. Every piece of the day (habits, supplements, water,
 * stands, weigh-in, sleep, mood, the day's line) is a row you tick off.
 */
export type TodoKind = "sleep" | "weight" | "habit" | "supp" | "workout" | "water" | "stand" | "meals" | "mood" | "note";

/** Morning things first, then the day's habits, then the running counts, then the evening bits. */
const RANK: Record<TodoKind, number> = {
  sleep: 0,
  weight: 1,
  habit: 2,
  supp: 3,
  workout: 4,
  water: 5,
  stand: 6,
  meals: 7,
  mood: 8,
  note: 9,
};

export interface TodoBase {
  key: string;
  kind: TodoKind;
  done: boolean;
  /** "HH:MM" for habits with a reminder time. */
  time?: string | null;
  /** Tie-break inside a kind (the habit's own order). */
  order?: number;
}

function compare(a: TodoBase, b: TodoBase) {
  const r = RANK[a.kind] - RANK[b.kind];
  if (r) return r;
  // Timed habits by the clock, before untimed ones.
  if (a.time && b.time && a.time !== b.time) return a.time.localeCompare(b.time);
  if (a.time && !b.time) return -1;
  if (!a.time && b.time) return 1;
  return (a.order ?? 0) - (b.order ?? 0);
}

/** Splits the list: what's left (in the order to do it) and what's done. */
export function splitTodos<T extends TodoBase>(items: T[]): { open: T[]; done: T[] } {
  const sorted = [...items].sort(compare);
  return { open: sorted.filter((i) => !i.done), done: sorted.filter((i) => i.done) };
}

/** A timed item whose time has passed today and isn't done yet. */
export function isLate(item: TodoBase, nowHHMM: string): boolean {
  return !item.done && Boolean(item.time) && item.time! < nowHHMM;
}
