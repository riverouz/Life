import { addDays, weekday, type Day } from "./dates";

/** A number about the body or the day that has a page of its own. */
export const STAT_IDS = ["habits", "sleep", "steps", "weight", "heart", "water", "mood", "energy", "calm", "stand", "drinks", "waist", "deep", "oxygen", "fat"] as const;
export type StatId = (typeof STAT_IDS)[number];
export type Series = ReadonlyMap<Day, number>;

/** Which way is good. 0: neither, it's only told. */
export const GOOD: Record<StatId, 1 | -1 | 0> = { habits: 1, sleep: 1, steps: 1, weight: 0, heart: -1, water: 1, mood: 1, energy: 1, calm: 1, stand: 1, drinks: -1, waist: 0, deep: 1, oxygen: 0, fat: 0 };
/** What grows until midnight: today isn't over, so it stays out of averages and comparisons. */
export const GROWS: ReadonlySet<StatId> = new Set<StatId>(["habits", "steps", "water", "stand", "drinks", "calm"]);
/** Numbers that move a little around a place of their own read better as a line. The others start at zero and are bars. */
export const LINES: ReadonlySet<StatId> = new Set<StatId>(["weight", "heart", "waist", "oxygen", "fat"]);

/** What a day aims for until a hand sets something else. */
export const USUAL_GOAL = { steps: 8000, sleep: 7 } as const;

export const RANGES = [7, 30, 90, 365] as const;
export type Range = (typeof RANGES)[number];

export type Slot = { from: Day; to: Day; value: number | null };
export type Summary = {
  slots: Slot[];
  avg: number | null;
  /** The same stretch of time just before, when it holds enough to compare with. */
  prev: number | null;
  delta: number | null;
  best: { day: Day; value: number } | null;
  /** Days that reached the goal, out of the days that were noted. */
  hit: number | null;
  noted: number;
};

const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
/** What a stretch needs before it is compared: three days of a week, more of a longer one. */
export const enough = (range: Range) => (range === 7 ? 3 : range === 30 ? 8 : range === 90 ? 20 : 45);

/** One stretch of a series up to `today`: a bar for each day, week (90d), or month (365d). */
export function summarize(id: StatId, s: Series, today: Day, range: Range, goal?: number | null): Summary {
  const at = (d: Day) => s.get(d) ?? null;
  const days = (end: Day) => Array.from({ length: range }, (_, i) => addDays(end, i - range + 1));
  const counts = (d: Day) => !(GROWS.has(id) && d === today);
  const got = (list: Day[]) => list.filter(counts).flatMap((d) => { const v = at(d); return v === null ? [] : [{ day: d, value: v }]; });
  const now = days(today), here = got(now), there = got(days(addDays(today, -range)));
  const slots: Slot[] = range === 365
    ? Array.from({ length: 12 }, (_, i) => {
        const to = addDays(today, (i - 11) * 30), span = Array.from({ length: 30 }, (_, k) => addDays(to, k - 29));
        return { from: span[0], to, value: mean(got(span).map((x) => x.value)) };
      })
    : range === 90
    ? Array.from({ length: 13 }, (_, i) => {
        const to = addDays(today, (i - 12) * 7), week = Array.from({ length: 7 }, (_, k) => addDays(to, k - 6));
        return { from: week[0], to, value: mean(got(week).map((x) => x.value)) };
      })
    : now.map((d) => ({ from: d, to: d, value: at(d) }));
  const avg = mean(here.map((x) => x.value));
  const prev = there.length >= enough(range) && here.length >= enough(range) ? mean(there.map((x) => x.value)) : null;
  // Today can be the best day before it is over, never the worst.
  const all = [...here, ...(counts(today) || at(today) === null ? [] : [{ day: today, value: at(today)! }])];
  const best = GOOD[id] === 0 || all.length < 2 ? null : all.reduce((a, b) => ((b.value - a.value) * GOOD[id] >= 0 ? b : a));
  return { slots, avg, prev, delta: avg !== null && prev !== null ? avg - prev : null, best, hit: goal && GOOD[id] === 1 ? all.filter((x) => x.value >= goal).length : null, noted: all.length };
}

/** The usual value on each day of the week over twelve weeks, 0 being Sunday. Null where fewer than three were noted. */
export function byWeekday(id: StatId, s: Series, today: Day): (number | null)[] {
  const all: number[][] = Array.from({ length: 7 }, () => []);
  for (let i = GROWS.has(id) ? 1 : 0; i < 84; i++) {
    const d = addDays(today, -i), v = s.get(d);
    if (v !== undefined) all[weekday(d)].push(v);
  }
  return all.map((xs) => (xs.length >= 3 ? mean(xs) : null));
}

// What makes a difference ----------------------------------------------------------

/** Something that was or wasn't so on a day. */
export type Factor = { id: string; on: (d: Day) => boolean | null };
export type Link = { id: string; withAvg: number; without: number; nWith: number; nWithout: number; strength: number; /** How far it is from what chance would make: 2.4 is about 1 in 100, 3 about 1 in 1000. */ sure: number };

export const LINK_DAYS = 60;
export const LINK_EACH = 5;
/** What a night shows the day before had made; the rest belongs to its own day. */
const LAG: Partial<Record<StatId, number>> = { sleep: 1, deep: 1, heart: 1 };
/** Numbers worth asking this about: how a person sleeps and feels, and how much of the day's habits they keep. */
export const OUTCOMES: ReadonlySet<StatId> = new Set<StatId>(["sleep", "deep", "mood", "energy", "heart", "habits"]);
/** Two that measure the same thing, or where one is part of the other, have nothing to tell about each other. */
const SAME: Partial<Record<StatId, readonly string[]>> = { deep: ["sleep"], sleep: ["deep"] };

/**
 * Days with something beside days without it, only where the good side is clearly better: at least five of
 * each, a gap of half the usual spread, and one that chance would seldom make (about 1 in 100), because many
 * things are tried at once. It says two things went together, never that one made the other.
 */
export function links(id: StatId, s: Series, factors: readonly Factor[], today: Day): Link[] {
  if (!OUTCOMES.has(id)) return [];
  const lag = LAG[id] ?? 0, out: Link[] = [];
  for (const f of factors) {
    // A habit is a part of the habits themselves.
    if (f.id === id || SAME[id]?.includes(f.id) || (id === "habits" && !(STAT_IDS as readonly string[]).includes(f.id))) continue;
    const yes: number[] = [], no: number[] = [];
    for (let i = 0; i < LINK_DAYS; i++) {
      const d = addDays(today, -i), v = s.get(d);
      if (v === undefined) continue;
      const cause = addDays(d, -lag);
      if (cause === today) continue; // that day isn't over
      const on = f.on(cause);
      if (on !== null) (on ? yes : no).push(v);
    }
    if (yes.length < LINK_EACH || no.length < LINK_EACH) continue;
    const a = mean(yes)!, b = mean(no)!, spread = Math.sqrt(mean([...yes.map((v) => (v - a) ** 2), ...no.map((v) => (v - b) ** 2)])!);
    const strength = ((a - b) * (GOOD[id] || 1)) / Math.max(spread, 1e-6);
    const sure = strength / Math.sqrt(1 / yes.length + 1 / no.length);
    if (strength >= 0.5 && sure >= 2.4) out.push({ id: f.id, withAvg: a, without: b, nWith: yes.length, nWithout: no.length, strength, sure });
  }
  return out.sort((x, y) => y.strength - x.strength).slice(0, 3);
}

export type Finding = Link & { of: StatId };
/** Asked of everything at once, some things would look related by chance alone, so this wants to be surer than one number's own page. */
const SURE_OF_ALL = 3;
/** The strongest of everything that went together, at most two about one number, so the list isn't all about sleep. */
export function findings(series: Record<StatId, Series>, factors: readonly Factor[], today: Day, max = 6): Finding[] {
  const all = [...OUTCOMES].flatMap((of) => links(of, series[of], factors, today).filter((l) => l.sure >= SURE_OF_ALL).slice(0, 2).map((l) => ({ ...l, of })));
  return all.sort((a, b) => b.strength - a.strength).slice(0, max);
}
/** How many days a number has to be noted before it can be asked what goes with it. */
export const TO_TELL = LINK_EACH * 2;
/** What is noted, but not often enough yet to say anything about: how many days are still missing. */
export function notYet(series: Record<StatId, Series>, today: Day, ids: readonly StatId[] = ["mood", "energy", "sleep"]): { id: StatId; left: number }[] {
  const from = addDays(today, -LINK_DAYS + 1);
  return ids.flatMap((id) => { const n = [...series[id].keys()].filter((d) => d >= from && d <= today).length; return n < TO_TELL ? [{ id, left: TO_TELL - n }] : []; });
}

/** Round limits for a chart of values: bars stand on zero, lines get a little air on both sides. */
export function scaleOf(id: StatId, values: readonly number[], goal?: number | null): { lo: number; hi: number } {
  const all = goal ? [...values, goal] : [...values];
  if (!all.length) return { lo: 0, hi: 1 };
  const hi = Math.max(...all), lo = Math.min(...all);
  if (!LINES.has(id)) return { lo: 0, hi: hi || 1 };
  const air = Math.max((hi - lo) * 0.18, 0.4);
  return { lo: lo - air, hi: hi + air };
}

/** Returns min, max, and count of finite populated slots, or null when fewer than two exist. */
export function slotRangeSpread(slots: readonly Slot[]): { min: number; max: number; count: number } | null {
  const vals = slots.flatMap((s) => (s.value !== null && Number.isFinite(s.value) ? [s.value] : []));
  if (vals.length < 2) return null;
  return { min: Math.min(...vals), max: Math.max(...vals), count: vals.length };
}

