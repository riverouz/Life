import { addDays, daysBetween, type Day } from "../dates";
import { lastWeek } from "./rules";
import type { Duel, Metric } from "./types";

/** What the loser can owe, by key, so each reads it in their own language. */
export const STAKES = ["stake.dinner", "stake.dishes", "stake.movie", "stake.dance"] as const;
const METRICS: readonly Metric[] = ["steps", "sleep", "water"];

export type Offer = { /** The Friday it starts on. */ friday: Day; metric: Metric; stake: string; was: { mine: number; theirs: number } | null };
/** What marks this Friday's offer as answered with a no, in the list of things seen. */
export const offerId = (friday: Day) => `duel-${friday}`;

/**
 * The duel Life suggests by itself, on Friday and still on Saturday: the one that closes on Saturday morning
 * has a next one that way, and it counts from Friday again. Null while one is on or asked for, once this
 * week had one, and after a "not this week". Both phones work out the same one, from what both can see.
 */
export function offerOf(i: { today: Day; days: Parameters<typeof lastWeek>[1]; duels: readonly Duel[]; me: string | null; seen: readonly string[] }): Offer | null {
  const wd = new Date(`${i.today}T00:00:00Z`).getUTCDay();
  if (wd !== 5 && wd !== 6) return null;
  const friday = wd === 5 ? i.today : addDays(i.today, -1);
  if (i.seen.includes(offerId(friday)) || i.duels.some((d) => !d.closed_at || d.starts >= friday)) return null;
  const last = [...i.duels].sort((a, b) => b.starts.localeCompare(a.starts))[0];
  // The closest race of last week is the one worth running, but not the same one twice in a row.
  const known = METRICS.flatMap((metric) => {
    const was = lastWeek(metric, i.days, i.me, friday);
    if (!was) return [];
    const sum = was.mine + was.theirs;
    return [{ metric, was, gap: sum > 0 ? Math.abs(was.mine - was.theirs) / sum : 1 }];
  }).sort((a, b) => a.gap - b.gap);
  const pick = known.find((x) => x.metric !== last?.metric) ?? known[0];
  const diff = daysBetween("2026-01-02", friday);
  const rawTurn = Number.isFinite(diff) ? Math.floor(diff / 7) : 0;
  const turn = ((rawTurn % STAKES.length) + STAKES.length) % STAKES.length;
  const stake = STAKES[turn] === last?.stake ? STAKES[(turn + 1) % STAKES.length] : STAKES[turn];
  return { friday, metric: pick?.metric ?? "steps", stake, was: pick?.was ?? null };
}
