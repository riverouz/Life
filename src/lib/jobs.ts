import { CHECKLIST, type CheckState, type Role } from "./checklist";
import { addDays, type Day } from "./dates";
import type { JobRow, Member } from "./duo/types";

/**
 * The wedding list as the screens read it. Two people share one list (rows on the server say what they
 * changed); one person alone keeps it on the phone. Either way it comes out of here the same.
 */
export type Seat = 0 | 1;
export type Who = Seat | "both";
export type Job = { id: string; /** null for a ready-made job, whose name is in the app's words. */ title: string | null; day: Day; who: Who; done: boolean; doneBy: Seat | null };

const inOrder = (a: Job, b: Job) => a.day.localeCompare(b.day) || a.id.localeCompare(b.id);

export function sharedJobs(rows: readonly JobRow[], members: readonly Pick<Member, "seat" | "role">[], wedding: Day): Job[] {
  const of = new Map(rows.map((r) => [r.id, r]));
  const seatOf = (role: Role) => members.find((m) => m.role === role)?.seat;
  const who = (r: JobRow | undefined, guess: Who): Who => (r?.who === "both" ? "both" : r?.who === "0" ? 0 : r?.who === "1" ? 1 : guess);
  const out: Job[] = [];
  for (const c of CHECKLIST) {
    const r = of.get(c.id);
    if (r?.gone_at) continue;
    const seat = c.role ? seatOf(c.role) : undefined;
    if (c.role && seat === undefined && !r) continue;
    out.push({ id: c.id, title: null, day: r?.day ?? addDays(wedding, -c.daysBefore), who: who(r, seat ?? "both"), done: !!r?.done_at, doneBy: r?.done_by ?? null });
  }
  for (const r of rows) {
    if (!r.title || r.gone_at) continue;
    out.push({ id: r.id, title: r.title, day: r.day ?? wedding, who: who(r, "both"), done: !!r.done_at, doneBy: r.done_by });
  }
  return out.sort(inOrder);
}

export function ownJobs(state: CheckState, role: Role, wedding: Day): Job[] {
  return [
    ...CHECKLIST.filter((c) => (!c.role || c.role === role) && !state.hidden.includes(c.id)).map((c): Job => ({ id: c.id, title: null, day: addDays(wedding, -c.daysBefore), who: 0, done: state.done.includes(c.id), doneBy: null })),
    ...state.custom.map((c): Job => ({ id: c.id, title: c.title, day: c.day, who: 0, done: state.done.includes(c.id), doneBy: null })),
  ].sort(inOrder);
}

export const isFor = (j: Job, seat: Seat | null | undefined): boolean => seat == null || j.who === "both" || j.who === seat;

/** What a phone kept for itself, ready to go into the shared list: ticks on ready-made jobs, and its own jobs. */
export function toBring(state: CheckState): { done: string[]; own: { id: string; title: string; day: Day; done: boolean }[] } {
  const known = new Set(CHECKLIST.map((c) => c.id));
  return { done: state.done.filter((id) => known.has(id)), own: state.custom.map((c) => ({ ...c, done: state.done.includes(c.id) })) };
}

/** The shared list back as one phone's own, for when the pair ends: their jobs and the ones for both. */
export function toKeep(jobs: readonly Job[], seat: Seat): CheckState {
  const mine = jobs.filter((j) => isFor(j, seat));
  return { done: jobs.filter((j) => j.done).map((j) => j.id), hidden: [], custom: mine.flatMap((j) => (j.title ? [{ id: j.id, title: j.title, day: j.day }] : [])) };
}

export type Group = { key: string; late: boolean; jobs: Job[] };
/** What's late first, then month by month. */
export function byMonth(jobs: readonly Job[], today: Day): Group[] {
  const out: Group[] = [];
  for (const j of jobs) {
    const late = !j.done && j.day < today;
    const key = late ? "late" : j.day.slice(0, 7);
    const g = out.find((x) => x.key === key);
    if (g) g.jobs.push(j);
    else out.push({ key, late, jobs: [j] });
  }
  return out;
}
