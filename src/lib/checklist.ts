import { addDays, daysBetween, type Day } from "./dates";

/**
 * The wedding to-do list, counted back from the date. Body prep (haircut, beard, skin,
 * suit pick-up) stays in the groom routine and the fittings in the suit card; they show
 * here as read-only rows from those plans, so nothing is listed twice.
 */
export type Role = "groom" | "bride";
export interface CheckItem {
  id: string;
  emoji: string;
  daysBefore: number;
  /** Only on the bride's list, or only on the groom's. */
  role?: Role;
}

export const CHECKLIST: readonly CheckItem[] = [
  { id: "guests", emoji: "📝", daysBefore: 90 },
  { id: "photo", emoji: "📸", daysBefore: 75 },
  { id: "cards", emoji: "💌", daysBefore: 60 },
  { id: "dress", emoji: "👗", daysBefore: 60, role: "bride" },
  { id: "makeupBook", emoji: "💄", daysBefore: 45, role: "bride" },
  { id: "music", emoji: "🎶", daysBefore: 45 },
  { id: "send", emoji: "📮", daysBefore: 30 },
  { id: "car", emoji: "🚗", daysBefore: 30, role: "groom" },
  { id: "henna", emoji: "🌿", daysBefore: 21, role: "bride" },
  { id: "rings", emoji: "💍", daysBefore: 21 },
  { id: "makeupTrial", emoji: "🪞", daysBefore: 14, role: "bride" },
  { id: "confirm", emoji: "✅", daysBefore: 14 },
  { id: "dayPlan", emoji: "🕰️", daysBefore: 10 },
  { id: "honeymoon", emoji: "🧳", daysBefore: 7 },
  { id: "timings", emoji: "📞", daysBefore: 3 },
  { id: "layout", emoji: "🛏️", daysBefore: 1 },
];

export interface CheckState {
  done: string[];
  hidden: string[];
  custom: { id: string; title: string; day: Day }[];
}

export const CHECK_KIND = "wedcheck";
export const CHECK_ID = "wedcheck";

export function cleanCheckState(raw: Record<string, unknown> | undefined): CheckState {
  const strs = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string").slice(0, 200) : []);
  const custom = Array.isArray(raw?.custom)
    ? (raw!.custom as unknown[])
        .filter((c): c is { id: string; title: string; day: Day } => {
          const o = c as Record<string, unknown>;
          return !!o && typeof o.id === "string" && typeof o.title === "string" && typeof o.day === "string" && /^\d{4}-\d{2}-\d{2}$/.test(o.day);
        })
        .slice(0, 60)
    : [];
  return { done: strs(raw?.done), hidden: strs(raw?.hidden), custom };
}

export type Row =
  | { kind: "item"; id: string; emoji: string; day: Day; done: boolean }
  | { kind: "custom"; id: string; title: string; day: Day; done: boolean }
  | { kind: "linked"; id: string; emoji: string; from: "cut" | "lastCut" | "fitting" | "beard"; day: Day };

/** Every row in date order. Items whose date has come stay until ticked. */
export function checklistRows(
  wedding: Day,
  role: Role,
  state: CheckState,
  linked: { id: string; emoji: string; from: "cut" | "lastCut" | "fitting" | "beard"; day: Day }[],
): Row[] {
  const rows: Row[] = [
    ...CHECKLIST.filter((c) => (!c.role || c.role === role) && !state.hidden.includes(c.id)).map(
      (c): Row => ({ kind: "item", id: c.id, emoji: c.emoji, day: addDays(wedding, -c.daysBefore), done: state.done.includes(c.id) }),
    ),
    ...state.custom.map((c): Row => ({ kind: "custom", id: c.id, title: c.title, day: c.day, done: state.done.includes(c.id) })),
    ...linked.map((l): Row => ({ kind: "linked", ...l })),
  ];
  const order = (r: Row) => (r.kind === "linked" ? 1 : 0);
  return rows.sort((a, b) => a.day.localeCompare(b.day) || order(a) - order(b) || a.id.localeCompare(b.id));
}

export function progress(rows: readonly Row[]): { done: number; total: number } {
  const own = rows.filter((r) => r.kind !== "linked") as Exclude<Row, { kind: "linked" }>[];
  return { done: own.filter((r) => r.done).length, total: own.length };
}

/** "In 12 days", "today" or "3 days late", as a number: positive is ahead. */
export function dueIn(today: Day, day: Day): number {
  return daysBetween(today, day);
}
