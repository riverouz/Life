/**
 * Today as one to-do list. Every piece of the day (habits, supplements, water,
 * stands, weigh-in, sleep, mood, the day's line) is a row you tick off.
 */
export type TodoKind = "sleep" | "weight" | "habit" | "supp" | "workout" | "water" | "stand" | "meals" | "mood" | "note" | "task";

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
  task: 2,
};

export interface TodoBase {
  key: string;
  kind: TodoKind;
  done: boolean;
  /** "HH:MM" for habits with a reminder time. */
  time?: string | null;
  /** Tie-break inside a kind (the habit's own order). */
  order?: number;
  /** When it belongs, if not by its time or kind (a supplement taken at night, say). */
  part?: Slot;
}

function compare(a: TodoBase, b: TodoBase) {
  const at = (i: TodoBase) => {
    const s = slotOf(i);
    return DAY_PARTS.indexOf(s === "any" ? "day" : s);
  };
  const p = at(a) - at(b);
  if (p) return p;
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

// Parts of the day ------------------------------------------------------------

export type DayPart = "morning" | "day" | "evening";
export const DAY_PARTS: DayPart[] = ["morning", "day", "evening"];

/** When a row belongs: the morning log-ins, the day's running work, the evening wind-down. */
export function partOf(item: Pick<TodoBase, "kind" | "time">): DayPart {
  if (item.time) return item.time < "12:00" ? "morning" : item.time < "17:00" ? "day" : "evening";
  switch (item.kind) {
    case "sleep":
    case "weight":
      return "morning";
    case "meals":
    case "mood":
    case "note":
      return "evening";
    default:
      return "day";
  }
}

export function partNow(hour: number): DayPart {
  return hour >= 5 && hour < 12 ? "morning" : hour >= 12 && hour < 17 ? "day" : "evening";
}

/** An untimed habit whose name says when it happens: bedtime ones at night, wake-up ones in the morning. */
export function habitPart(name: string): DayPart | undefined {
  if (/\b(bed|bedtime|sleep|night|midnight|evening|wind[- ]?down)\b|نوم|نام|سرير|الليل|بالليل|المسا|مساء/i.test(name)) return "evening";
  if (/\b(morning|wake|sunrise|breakfast)\b|الصبح|صباح|فطور|ريوگ|الفجر|استيقاظ/i.test(name)) return "morning";
  return undefined;
}

/** Where a row sits in the day; "any" for the running counts that last all day (water, stands). */
export type Slot = DayPart | "any";

export function slotOf(item: Pick<TodoBase, "kind" | "time" | "part">): Slot {
  if (item.part) return item.part;
  if (item.kind === "water" || item.kind === "stand") return "any";
  return partOf(item);
}

/**
 * Today's list in the order that fits the clock: what belongs to this part of the day first,
 * then the all-day counts, then what comes later, and anything still open from earlier last.
 * Inside a group the usual order holds. Done rows are left out (they fold away). Pure.
 */
export function todayOrder<T extends TodoBase>(items: T[], hour: number): T[] {
  const now = DAY_PARTS.indexOf(partNow(hour));
  const rank = (i: T) => {
    const s = slotOf(i);
    if (s === "any") return 1;
    const d = DAY_PARTS.indexOf(s) - now;
    return d === 0 ? 0 : d > 0 ? 1 + d : 4 + d + DAY_PARTS.length;
  };
  return items
    .filter((i) => !i.done)
    .sort((a, b) => rank(a) - rank(b) || compare(a, b));
}

/** Open rows in their parts of the day, in order; empty parts dropped. */
export function groupByPart<T extends TodoBase>(open: T[]): { part: DayPart; items: T[] }[] {
  return DAY_PARTS.map((part) => ({ part, items: open.filter((i) => partOf(i) === part) })).filter((g) => g.items.length);
}

// What a day asks for ----------------------------------------------------------

export interface ChecklistConfig {
  showSleep: boolean;
  showMood: boolean;
  showMeals: boolean;
  showNotes: boolean;
  showStands: boolean;
  waterGoal: number;
  standGoal: number;
  workoutGoal: number;
  /** Meals that count as a full day: how many you eat (3 unless set), at most 2 in Ramadan. */
  mealsGoal?: number;
}

/** Everything logged on one day, reduced to what the list needs. */
export interface DayFacts {
  sleep: boolean;
  weight: boolean;
  water: number;
  stand: number;
  meals: number;
  /** Meals skipped on purpose; with the logged ones, all three marked counts as done. */
  mealsSkipped?: number;
  mood: boolean;
  note: boolean;
}

export interface ChecklistInput {
  cfg: ChecklistConfig;
  facts: DayFacts;
  /** Habits due that day (already empty on an away day), with whether they were done. */
  habits: { id: string; done: boolean; time?: string | null; order: number }[];
  supplements: { id: string; done: boolean; order: number }[];
  away: boolean;
  trained: boolean;
  /** Training days that week up to and including this day. */
  trainedWeekSoFar: number;
  /** A named rest day. The list does not ask for a workout unless you already trained. */
  restDay?: boolean;
}

/**
 * The rows one day asks for and which are done. Today's list and the week strip
 * both come from here, so a ring in the strip means the same thing as the list.
 */
export function checklist(input: ChecklistInput): TodoBase[] {
  const { cfg, facts } = input;
  const rows: TodoBase[] = [];
  if (cfg.showSleep) rows.push({ key: "sleep", kind: "sleep", done: facts.sleep });
  rows.push({ key: "weight", kind: "weight", done: facts.weight });
  for (const h of input.habits) rows.push({ key: h.id, kind: "habit", done: h.done, time: h.time ?? null, order: h.order });
  if (!input.away) for (const s of input.supplements) rows.push({ key: s.id, kind: "supp", done: s.done, order: s.order });
  // A named rest day stays quiet. Otherwise the row stays until the week's aim is met, or you already trained.
  const askWorkout = !input.away && (input.trained || (!input.restDay && input.trainedWeekSoFar < cfg.workoutGoal));
  if (askWorkout) rows.push({ key: "workout", kind: "workout", done: input.trained });
  rows.push({ key: "water", kind: "water", done: facts.water >= cfg.waterGoal });
  if (cfg.showStands) rows.push({ key: "stand", kind: "stand", done: facts.stand >= cfg.standGoal });
  if (cfg.showMeals) rows.push({ key: "meals", kind: "meals", done: facts.meals >= (cfg.mealsGoal ?? 3) || facts.meals + (facts.mealsSkipped ?? 0) >= 3 });
  if (cfg.showMood) rows.push({ key: "mood", kind: "mood", done: facts.mood });
  if (cfg.showNotes) rows.push({ key: "note", kind: "note", done: facts.note });
  return rows;
}

/**
 * Today's modes reshape the list. Travelling drops the gym, stands and supplements so a trip
 * doesn't read as a bad day. Ramadan counts two meals (suhoor and iftar) as a full day.
 */
export function withModes(input: ChecklistInput, modes: { travel: boolean; ramadan: boolean }): ChecklistInput {
  let out = input;
  if (modes.travel) out = { ...out, supplements: [], restDay: true, cfg: { ...out.cfg, showStands: false } };
  if (modes.ramadan) out = { ...out, cfg: { ...out.cfg, mealsGoal: Math.min(out.cfg.mealsGoal ?? 3, 2) } };
  return out;
}

/** Share of a day's list that got done, 0..1. */
export function dayScore(rows: TodoBase[]): number {
  return rows.length ? rows.filter((r) => r.done).length / rows.length : 0;
}
