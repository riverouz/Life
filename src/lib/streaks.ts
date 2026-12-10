import { addDays, daysBetween, type Day } from "./dates";
import { isDue, previousDue, type Schedule } from "./schedule";

export type HabitStatus =
  | "done-today" // checked today
  | "new" // started today, nothing to judge yet
  | "on-track" // yesterday was done
  | "missed-once" // yesterday missed: totally fine, comeback day
  | "missed-twice" // two or more in a row: gentle nudge
  | "rest"; // not scheduled today

export interface HabitStats {
  status: HabitStatus;
  /** Consecutive done days ending today (or yesterday if today isn't done yet). */
  current: number;
  best: number;
  /** Days spanned by the current "never miss twice" chain (single misses allowed). */
  chain: number;
  /** Missed days in a row, ending yesterday. Today never counts: it isn't over. */
  missedInARow: number;
  /** Share of the last 30 days done (0..1). Today only counts once it's done. */
  last30: number;
}

/**
 * Stats for one habit.
 * @param done   days the habit was done
 * @param start  first day the habit existed (earlier days are never misses)
 * @param today  today's local day
 */
export function habitStats(
  done: ReadonlySet<Day>,
  start: Day,
  today: Day,
  plan?: Pick<Schedule, "frequency" | "everyN" | "days">,
): HabitStats {
  if (plan && (plan.frequency === "days" || (plan.frequency === "interval" && plan.everyN > 1))) {
    return scheduledStats(done, start, today, plan);
  }
  if (start > today) start = today;
  const has = (d: Day) => done.has(d);
  const doneToday = has(today);
  const yesterday = addDays(today, -1);
  const end = doneToday ? today : yesterday; // last day we can judge

  let current = 0;
  for (let d = end; d >= start && has(d); d = addDays(d, -1)) current++;

  let missedInARow = 0;
  if (!doneToday) {
    for (let d = yesterday; d >= start && !has(d); d = addDays(d, -1)) missedInARow++;
  }

  // Never-miss-twice chain: walk back until two misses in a row.
  let earliestDone: Day | null = null;
  let misses = 0;
  for (let d = end; d >= start; d = addDays(d, -1)) {
    if (has(d)) {
      misses = 0;
      earliestDone = d;
    } else if (++misses === 2) {
      break;
    }
  }
  const chain = earliestDone ? daysBetween(earliestDone, end) + 1 : 0;

  let best = 0;
  let run = 0;
  let prev: Day | null = null;
  for (const d of [...done].filter((d) => d >= start && d <= today).sort()) {
    run = prev && addDays(prev, 1) === d ? run + 1 : 1;
    best = Math.max(best, run);
    prev = d;
  }

  const windowStart = [addDays(today, -29), start].sort()[1];
  let eligible = 0;
  let hits = 0;
  for (let d = windowStart; d <= end; d = addDays(d, 1)) {
    eligible++;
    if (has(d)) hits++;
  }

  let status: HabitStatus;
  if (doneToday) status = "done-today";
  else if (start === today) status = "new";
  else if (missedInARow === 0) status = "on-track";
  else if (missedInARow === 1) status = "missed-once";
  else status = "missed-twice";

  return {
    status,
    current,
    best,
    chain: missedInARow >= 2 ? 0 : chain,
    missedInARow,
    last30: eligible ? hits / eligible : 0,
  };
}

/** Kind words for each state. Never guilt. */
export function statusLine(s: HabitStats): string {
  switch (s.status) {
    case "done-today":
      return s.current > 1 ? `${s.current}-day streak` : "Done today";
    case "new":
      return "Day one starts with one tap";
    case "on-track":
      return s.current > 0 ? `${s.current}-day streak · keep it going` : "Ready when you are";
    case "missed-once":
      return "Missed yesterday · today's the comeback";
    case "missed-twice":
      return "A couple of days off · one tap gets you back";
    case "rest":
      return s.current > 0 ? `${s.current}-day streak · not today` : "Not today";
  }
}

function scheduledStats(
  done: ReadonlySet<Day>,
  start: Day,
  today: Day,
  plan: Pick<Schedule, "frequency" | "everyN" | "days">,
): HabitStats {
  if (start > today) start = today;
  const schedule: Schedule = { ...plan, startDay: start, remindAt: null };
  const has = (d: Day) => done.has(d);
  const dueToday = isDue(schedule, today);
  const doneToday = dueToday && has(today);
  const end = doneToday ? today : previousDue(schedule, today);

  let current = 0;
  for (let d = end; d && has(d); d = previousDue(schedule, d)) current++;

  let missedInARow = 0;
  if (!doneToday) {
    for (let d = previousDue(schedule, today); d && !has(d); d = previousDue(schedule, d)) missedInARow++;
  }

  let earliestDone: Day | null = null;
  let misses = 0;
  for (let d = end; d; d = previousDue(schedule, d)) {
    if (has(d)) {
      misses = 0;
      earliestDone = d;
    } else if (++misses === 2) {
      break;
    }
  }
  const chain = earliestDone && end ? daysBetween(earliestDone, end) + 1 : 0;

  let best = 0;
  let run = 0;
  for (let d = start; d <= today; d = addDays(d, 1)) {
    if (!isDue(schedule, d)) continue;
    if (has(d)) {
      run++;
      best = Math.max(best, run);
    } else if (d < today) {
      run = 0;
    }
  }

  const windowStart = [addDays(today, -29), start].sort()[1];
  let eligible = 0;
  let hits = 0;
  const last = end ?? today;
  for (let d = windowStart; d <= last; d = addDays(d, 1)) {
    if (!isDue(schedule, d)) continue;
    if (d === today && !doneToday) continue;
    eligible++;
    if (has(d)) hits++;
  }

  let status: HabitStatus;
  if (doneToday) status = "done-today";
  else if (!dueToday && missedInARow === 0) status = "rest";
  else if (start === today) status = "new";
  else if (missedInARow === 0) status = "on-track";
  else if (missedInARow === 1) status = "missed-once";
  else status = "missed-twice";

  return {
    status,
    current,
    best,
    chain: missedInARow >= 2 ? 0 : chain,
    missedInARow,
    last30: eligible ? hits / eligible : 0,
  };
}
