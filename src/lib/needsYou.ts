import type { Day } from "./dates";

/** One thing that needs the person today, for the line at the top of Today. */
export interface Need {
  key: string;
  title: string;
}

export interface NeedsInput {
  today: Day;
  /** Open one-off tasks shown today (today's and those carried from earlier days). */
  tasks: { id: string; title: string; day: Day; time: string | null; done: boolean }[];
  /** Wedding checklist rows that are due today or overdue and not ticked. */
  wedding: { id: string; title: string; day: Day }[];
  /** Timed rows on today's list whose time has passed and that are still open. */
  late: { key: string; title: string }[];
  now: string;
}

/**
 * What needs you today, most pressing first: things carried over from earlier days,
 * overdue wedding items, then today's to-dos (timed ones by the clock), then rows running late.
 * The same title is named once. Pure.
 */
export function whatNeedsYou(i: NeedsInput): Need[] {
  const open = i.tasks.filter((x) => !x.done);
  const carried = open.filter((x) => x.day < i.today);
  const todays = open
    .filter((x) => x.day === i.today)
    .sort((a, b) => (a.time ?? "99").localeCompare(b.time ?? "99"));
  const list: Need[] = [
    ...carried.map((x) => ({ key: `task-${x.id}`, title: x.title })),
    ...i.wedding.filter((w) => w.day < i.today).map((w) => ({ key: `wed-${w.id}`, title: w.title })),
    ...todays.map((x) => ({ key: `task-${x.id}`, title: x.title })),
    ...i.wedding.filter((w) => w.day === i.today).map((w) => ({ key: `wed-${w.id}`, title: w.title })),
    ...i.late,
  ];
  const seen = new Set<string>();
  return list.filter((n) => {
    const k = n.title.trim().toLowerCase();
    if (!k || seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}
