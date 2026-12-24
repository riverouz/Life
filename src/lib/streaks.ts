import { addDays, type Day } from "./dates";
import { t, type Lang } from "./i18n";
import { walk } from "./run";
import { isDue, previousDue, type Schedule } from "./schedule";

export type HabitStatus =
  | "done-today" // checked today
  | "new" // started today, nothing to judge yet
  | "on-track" // yesterday was done
  | "missed-once" // the last due day was missed
  | "missed-twice" // more than one due day missed: the run starts over
  | "rest"; // not scheduled today

export interface HabitStats {
  status: HabitStatus;
  /** Kept days in the run that is going. One missed day in seven doesn't end it (see run.ts). */
  current: number;
  best: number;
  /** Missed days that a run got over. */
  spares: ReadonlySet<Day>;
  /** Missed days in a row, ending yesterday. Today never counts: it isn't over. */
  missedInARow: number;
  /** Share of the last 30 days done (0..1). Today only counts once it's done. */
  last30: number;
}

/** Every day from `start` to `end` that counts, and whether it was kept. */
function* counted(start: Day, end: Day, has: (d: Day) => boolean, counts: (d: Day) => boolean) {
  for (let d = start; d <= end; d = addDays(d, 1)) if (counts(d)) yield { day: d, on: has(d) };
}

/**
 * Stats for one habit.
 * @param done   days the habit was done
 * @param start  first day the habit existed (earlier days are never misses)
 * @param today  today's local day
 */
/** A day you marked away. The return day itself counts again. */
export function dayIsAway(day: Day, from?: Day | null, until?: Day | null): boolean {
  return Boolean(from && until && day >= from && day < until);
}

export function habitStats(
  done: ReadonlySet<Day>,
  start: Day,
  today: Day,
  plan?: Pick<Schedule, "frequency" | "everyN" | "days">,
  skip?: (day: Day) => boolean,
): HabitStats {
  if (plan && (plan.frequency === "days" || (plan.frequency === "interval" && plan.everyN > 1))) {
    return scheduledStats(done, start, today, plan, skip);
  }
  if (start > today) start = today;
  const paused = (d: Day) => Boolean(skip?.(d));
  const has = (d: Day) => done.has(d);
  const doneToday = !paused(today) && has(today);

  const openOnOrBefore = (d: Day): Day | null => {
    let x: Day | null = d;
    while (x && x >= start && paused(x)) x = x > start ? addDays(x, -1) : null;
    return x && x >= start ? x : null;
  };

  const end = doneToday ? today : openOnOrBefore(addDays(today, -1));

  let missedInARow = 0;
  if (!doneToday && !paused(today)) {
    for (let d = openOnOrBefore(addDays(today, -1)); d && d >= start; d = openOnOrBefore(addDays(d, -1))) {
      if (has(d)) break;
      missedInARow++;
    }
  }

  const { current, best, spares } = walk(counted(start, doneToday ? today : addDays(today, -1), has, (d) => !paused(d)));

  const windowStart = [addDays(today, -29), start].sort()[1];
  const lastCounted = end ?? today;
  let eligible = 0;
  let hits = 0;
  for (let d = windowStart; d <= lastCounted; d = addDays(d, 1)) {
    if (paused(d)) continue;
    if (d === today && !doneToday) continue;
    eligible++;
    if (has(d)) hits++;
  }

  let status: HabitStatus;
  if (doneToday) status = "done-today";
  else if (paused(today)) status = "rest";
  else if (start === today) status = "new";
  else if (missedInARow === 0) status = "on-track";
  else if (missedInARow === 1) status = "missed-once";
  else status = "missed-twice";

  return {
    status,
    current,
    best,
    spares,
    missedInARow,
    last30: eligible ? hits / eligible : 0,
  };
}

const MILESTONE_LENGTHS = [3, 7, 14, 21, 30, 50, 75, 100, 150, 200, 365];

/** Days a streak first landed on 3, 7, 14… Bridged across time away. */
export function reachedMilestones(
  done: ReadonlySet<Day>,
  start: Day,
  today: Day,
  skip?: (day: Day) => boolean,
): { day: Day; streak: number }[] {
  const { reached } = walk(counted(start, done.has(today) ? today : addDays(today, -1), (d) => done.has(d), (d) => !skip?.(d)));
  return reached.filter((x) => MILESTONE_LENGTHS.includes(x.run)).map((x) => ({ day: x.day, streak: x.run }));
}

/** Short line under a habit. A run that is over is a zero, said plainly. */
export function statusLine(s: HabitStats, lang: Lang = "en"): string {
  switch (s.status) {
    case "done-today":
      return s.current > 1 ? t(lang, "streak.n", { n: s.current }) : t(lang, "streak.done");
    case "new":
      return t(lang, "streak.dayOne");
    case "on-track":
      return s.current > 0 ? t(lang, "streak.keep", { n: s.current }) : t(lang, "streak.ready");
    case "missed-once":
    case "missed-twice":
      return s.current > 0 ? t(lang, "streak.keep", { n: s.current }) : t(lang, "streak.zero");
    case "rest":
      return s.current > 0 ? t(lang, "streak.rest", { n: s.current }) : t(lang, "streak.off");
  }
}

function scheduledStats(
  done: ReadonlySet<Day>,
  start: Day,
  today: Day,
  plan: Pick<Schedule, "frequency" | "everyN" | "days">,
  skip?: (day: Day) => boolean,
): HabitStats {
  if (start > today) start = today;
  const schedule: Schedule = { ...plan, startDay: start, remindAt: null };
  const paused = (d: Day) => Boolean(skip?.(d));
  const has = (d: Day) => done.has(d);
  const previousCounted = (from: Day): Day | null => {
    let d = previousDue(schedule, from);
    while (d && paused(d)) d = previousDue(schedule, d);
    return d;
  };
  const dueToday = isDue(schedule, today) && !paused(today);
  const doneToday = dueToday && has(today);
  const end = doneToday ? today : previousCounted(today);

  let missedInARow = 0;
  if (!doneToday && !paused(today)) {
    for (let d = previousCounted(today); d && !has(d); d = previousCounted(d)) missedInARow++;
  }

  const { current, best, spares } = walk(counted(start, doneToday ? today : addDays(today, -1), has, (d) => isDue(schedule, d) && !paused(d)));

  const windowStart = [addDays(today, -29), start].sort()[1];
  let eligible = 0;
  let hits = 0;
  const last = end ?? today;
  for (let d = windowStart; d <= last; d = addDays(d, 1)) {
    if (!isDue(schedule, d) || paused(d)) continue;
    if (d === today && !doneToday) continue;
    eligible++;
    if (has(d)) hits++;
  }

  let status: HabitStatus;
  if (doneToday) status = "done-today";
  else if (paused(today) || (!dueToday && missedInARow === 0)) status = "rest";
  else if (start === today) status = "new";
  else if (missedInARow === 0) status = "on-track";
  else if (missedInARow === 1) status = "missed-once";
  else status = "missed-twice";

  return {
    status,
    current,
    best,
    spares,
    missedInARow,
    last30: eligible ? hits / eligible : 0,
  };
}
