import { daysBetween, type Day } from "../dates";
import { KINDS, newThing, sayIt, thingsOf } from "./things";
import type { Lang, Thing } from "./types";

/** The wedding day runs from five in the morning to five the next: a party that ends at one still belongs to it. */
const START = 300, WHOLE = 1440;
const CLOCK_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;
const mins = (c: string): number => {
  const m = CLOCK_RE.exec(c);
  return m ? Number(m[1]) * 60 + Number(m[2]) : NaN;
};
const clockOf = (pos: number): string => {
  const m = Number.isFinite(pos) ? (((Math.round(pos) + START) % WHOLE) + WHOLE) % WHOLE : START;
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
};
/** How many minutes into the day a clock time is. */
export const posOf = (clock: string): number => {
  const m = mins(clock);
  return Number.isFinite(m) ? (m - START + WHOLE) % WHOLE : WHOLE;
};
/** The same for right now: negative before the day begins, `WHOLE` and more once it is over. */
export const nowPos = (today: Day, wedding: Day, minute: number): number => daysBetween(wedding, today) * WHOLE + minute - START;
export const isOn = (pos: number | null): pos is number => pos !== null && Number.isFinite(pos) && pos >= 0 && pos < WHOLE;

const at = (t: Thing): number => (t.clock ? posOf(t.clock) : WHOLE);
export const stepsOf = (things: readonly Thing[]): Thing[] => thingsOf(things, "day").sort((a, b) => at(a) - at(b) || a.id.localeCompare(b.id));
/** What is going on and what comes next. A step that is ticked off early makes room for the next one. */
export function planAt(steps: readonly Thing[], pos: number): { on: Thing | null; next: Thing | null; /** Minutes until then. */ left: number } {
  const begun = steps.filter((t) => at(t) <= pos).at(-1), next = steps.find((t) => at(t) > pos && at(t) < WHOLE && !t.done_at) ?? null;
  return { on: begun && !begun.done_at ? begun : null, next, left: next ? at(next) - pos : 0 };
}
/** Everything still ahead, that much later. The last hour of the night has nowhere to go. */
export const pushBack = (steps: readonly Thing[], pos: number, by = 15): { t: Thing; clock: string }[] =>
  steps.filter((t) => at(t) > pos && at(t) + by < WHOLE && !t.done_at).map((t) => ({ t, clock: clockOf(at(t) + by) }));
/** An hour after the last step, for the next one written. */
export function freeClock(steps: readonly Thing[]): string {
  const last = steps.filter((t) => t.clock).at(-1);
  return last ? clockOf(Math.min(at(last) + 60, WHOLE - 1)) : "09:00";
}

/** A day most weddings would recognise, to change from there. */
const FIRST: readonly string[] = ["Breakfast", "Barber", "Hair and make-up", "Get dressed", "Photos of the two", "Guests arrive", "Zaffa", "First dance", "Dinner", "The cake"];
export function startPlan(lang: Lang, seats: { groom?: 0 | 1; bride?: 0 | 1 }): void {
  for (const k of KINDS.day) for (const x of k.ideas) {
    if (!FIRST.includes(x[0])) continue;
    const seat = x[0] === "Barber" ? seats.groom : x[0] === "Hair and make-up" ? seats.bride : undefined;
    void newThing("day", sayIt(x, lang), { kind: k.id, clock: x[2], who: seat === undefined ? "both" : (String(seat) as "0" | "1") });
  }
}

/** The plan as the phone's own reminders and cards read it: my steps and the ones for both. */
export const mineFor = (steps: readonly Thing[], seat: 0 | 1): { id: string; time: string; label: string }[] =>
  steps.filter((t) => t.clock && (t.who === null || t.who === "both" || t.who === String(seat))).slice(0, 40).map((t) => ({ id: t.id, time: t.clock!, label: t.title }));

/** The short things there's time to say on the day. */
export const DAY_WORDS = ["ready", "way", "see"] as const;
export type DayWord = (typeof DAY_WORDS)[number];

/** Formats the wedding-day timeline as clean shareable plain text for clipboard or chat. */
export function formatDayScheduleText(steps: readonly Thing[], heading: string): string {
  const lines = steps.map((t) => `${t.done_at ? "✓" : "•"} ${t.clock ?? "--:--"}  ${t.title}${t.note ? ` (${t.note})` : ""}`);
  return [heading, ...lines].join("\n").trim();
}
