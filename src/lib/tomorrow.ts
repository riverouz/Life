// The evening look ahead on Today: what tomorrow holds, in a handful of chips.

import { stepsFor } from "./care";
import { MILESTONES } from "./journey";

export type TomorrowItem =
  | { kind: "wedding" }
  | { kind: "milestone"; n: number }
  | { kind: "groom"; id: string; emoji: string }
  | { kind: "suit" }
  | { kind: "gym" }
  | { kind: "rest" }
  | { kind: "report" }
  | { kind: "list"; n: number };

export interface TomorrowInput {
  /** Days from tomorrow to the wedding. */
  left: number;
  /** null when no gym days are picked. */
  gymDay: boolean | null;
  /** How many things tomorrow's list will hold. */
  count: number;
  /** 0 = Sunday … 6 = Saturday, for tomorrow. */
  weekday: number;
  groomOff: readonly string[];
  suitTomorrow: boolean;
  role?: "groom" | "bride";
}

/** Most important first: the wedding, a milestone, groom steps that fall due, the suit, then the routine. */
export function tomorrowItems(i: TomorrowInput): TomorrowItem[] {
  if (i.left < 0) return [];
  if (i.left === 0) return [{ kind: "wedding" }];
  const out: TomorrowItem[] = [];
  if ((MILESTONES as readonly number[]).includes(i.left)) out.push({ kind: "milestone", n: i.left });
  for (const s of stepsFor(i.role ?? "groom")) {
    if (s.daysBefore === i.left && !i.groomOff.includes(s.id)) out.push({ kind: "groom", id: s.id, emoji: s.emoji });
  }
  if (i.suitTomorrow) out.push({ kind: "suit" });
  if (i.gymDay != null) out.push({ kind: i.gymDay ? "gym" : "rest" });
  if (i.weekday === 5) out.push({ kind: "report" });
  if (i.count > 0) out.push({ kind: "list", n: i.count });
  return out;
}
