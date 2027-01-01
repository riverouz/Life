import { addDays, daysBetween } from "../dates";
import type { Duel, DuelDay, Goal, GoalAdd, MealSlot, Metric, Part, Reveal } from "./types";

/** Which plate the camera offers at this hour. */
export function slotAt(hour: number): MealSlot {
  if (hour >= 4 && hour < 11) return "breakfast";
  if (hour >= 11 && hour < 17) return "lunch";
  if (hour >= 17 || hour < 2) return "dinner";
  return "snack";
}

/** The meal of the hour and the day it belongs to: a dinner at half past midnight is still last evening's. */
export const mealNow = (today: string, hour: number): { day: string; slot: MealSlot } => ({ day: hour < 2 ? addDays(today, -1) : today, slot: slotAt(hour) });

export type RevealState = "empty" | "theirs" | "mine" | "open" | "eaten";
/** Who is in: nobody, only them, only me, or both. Or one was in for so long that it was eaten. */
export function revealState(r: Reveal | undefined, me: string | null): RevealState {
  if (!r || !r.done.length) return "empty";
  if (r.opened_at) return "open";
  if (r.eaten_at) return "eaten";
  return me && r.done.includes(me) ? "mine" : "theirs";
}
export const partOf = (parts: Part[], r: Reveal | undefined, user: string | null | undefined): Part | undefined =>
  r && user ? parts.find((p) => p.reveal_id === r.id && p.user_id === user) : undefined;

export type Score = { mine: number; theirs: number; pull: number; left: number; ended: boolean; closable: boolean };
/** Totals and where the rope sits: 1 is all mine, -1 all theirs. A tenth of the total ahead moves it a third of the way. */
export function duelScore(d: Duel, days: DuelDay[], me: string | null, today: string): Score {
  let mine = 0;
  let theirs = 0;
  for (const x of days) {
    if (x.duel_id !== d.id) continue;
    if (x.user_id === me) mine += x.value;
    else theirs += x.value;
  }
  const all = mine + theirs;
  const lead = all ? (mine - theirs) / all : 0;
  const gone = daysBetween(d.starts, today);
  return { mine, theirs, pull: Math.max(-1, Math.min(1, lead * 3.3)), left: Math.max(0, 7 - gone), ended: gone >= 7, closable: gone >= 8 };
}

/** Steps with a comma, sleep as hours and minutes, water as glasses. */
export function amount(metric: Metric, n: number): string {
  const safe = Number.isFinite(n) ? Math.max(0, n) : 0;
  if (metric === "sleep") {
    const mins = Math.round(safe);
    return `${Math.floor(mins / 60)}:${String(mins % 60).padStart(2, "0")}`;
  }
  return Math.round(safe).toLocaleString("en-US");
}

export function goalSum(g: Goal, adds: GoalAdd[], me: string | null): { mine: number; theirs: number; share: number } {
  let mine = 0;
  let theirs = 0;
  for (const a of adds) {
    if (a.goal_id !== g.id || !Number.isFinite(a.amount)) continue;
    if (a.user_id === me) mine += a.amount;
    else theirs += a.amount;
  }
  const target = Number.isFinite(g.target) && g.target > 0 ? g.target : 0;
  return { mine, theirs, share: target > 0 ? Math.max(0, Math.min(1, (mine + theirs) / target)) : 0 };
}

/** What one tap adds: ones and fives or tens for small goals, and as much more as the goal is bigger. */
export function goalSteps(target: number): number[] {
  if (!Number.isFinite(target) || target < 20) return [1];
  if (target < 100) return [1, 5];
  const one = 10 ** (Math.floor(Math.log10(target)) - 2);
  return [one, one * 10];
}

/** Days in a row, up to today or yesterday, on which both plates opened at least once. */
export function streak(reveals: Reveal[], today: string): number {
  const days = new Set(reveals.filter((r) => r.kind === "meal" && r.opened_at).map((r) => r.day));
  let d = days.has(today) ? today : addDays(today, -1);
  let n = 0;
  while (days.has(d)) {
    n++;
    d = addDays(d, -1);
  }
  return n;
}

/** What a duel over the seven days before today would have come to, from what the two already see of each other. Null while either side has fewer than three days. */
export function lastWeek(metric: Metric, days: readonly { user_id: string; day: string; data: Partial<Record<Metric, unknown>> }[], me: string | null, today: string): { mine: number; theirs: number } | null {
  const from = addDays(today, -7), sum = { mine: 0, theirs: 0 }, n = { mine: 0, theirs: 0 };
  for (const x of days) {
    const v = Number(x.data[metric]);
    if (x.day < from || x.day >= today || !(v > 0)) continue;
    const side = x.user_id === me ? "mine" : "theirs";
    sum[side] += v;
    n[side]++;
  }
  return n.mine < 3 || n.theirs < 3 ? null : sum;
}
