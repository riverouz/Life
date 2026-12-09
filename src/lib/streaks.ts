import { addDays, type Day } from "./dates";
import { isDue, previousDue, type Schedule } from "./schedule";

export type HabitStatus =
  | "done-today" // due today and checked
  | "new" // first due day, not checked yet
  | "open" // streak is alive and today is still due
  | "broken" // a due day passed with no check. The streak is 0.
  | "rest"; // not due today, and the streak is still alive

export interface HabitStats {
  status: HabitStatus;
  /** Consecutive due days done, ending at the last finished due day (today counts once it's done). */
  current: number;
  best: number;
  /** Share of due days in the last 30 that were done. An unfinished today is left out. */
  last30: number;
}

/**
 * A real streak. A missed due day ends it. A day the habit isn't scheduled
 * does not count and does not break it. Today stays open until it's done.
 */
export function habitStats(done: ReadonlySet<Day>, schedule: Schedule, today: Day): HabitStats {
  const start = schedule.startDay > today ? today : schedule.startDay;
  const plan: Schedule = { ...schedule, startDay: start };
  const dueToday = isDue(plan, today);
  const doneToday = dueToday && done.has(today);

  const anchor = doneToday ? today : previousDue(plan, today);
  let current = 0;
  for (let d = anchor; d && done.has(d); d = previousDue(plan, d)) current++;

  let best = 0;
  let run = 0;
  for (let d = start; d <= today; d = addDays(d, 1)) {
    if (!isDue(plan, d)) continue;
    if (done.has(d)) {
      run++;
      best = Math.max(best, run);
    } else if (d < today) {
      run = 0;
    }
  }

  const windowStart = [addDays(today, -29), start].sort()[1];
  let eligible = 0;
  let hits = 0;
  for (let d = windowStart; d <= today; d = addDays(d, 1)) {
    if (!isDue(plan, d)) continue;
    if (d === today && !done.has(d)) continue;
    eligible++;
    if (done.has(d)) hits++;
  }

  const hadDueBefore = previousDue(plan, today) !== null;
  let status: HabitStatus;
  if (doneToday) status = "done-today";
  else if (!dueToday && current > 0) status = "rest";
  else if (!dueToday && hadDueBefore) status = "broken";
  else if (!dueToday) status = "rest";
  else if (!hadDueBefore) status = "new";
  else if (current > 0) status = "open";
  else status = "broken";

  return { status, current, best, last30: eligible ? hits / eligible : 0 };
}

export function statusLine(s: HabitStats): string {
  const days = s.current === 1 ? "1-day streak" : `${s.current}-day streak`;
  switch (s.status) {
    case "done-today":
      return s.current > 0 ? days : "Done today";
    case "new":
      return "Starts today";
    case "open":
      return `${days} · today keeps it`;
    case "broken":
      return "Streak: 0";
    case "rest":
      return s.current > 0 ? `${days} · off today` : "Off today";
  }
}
