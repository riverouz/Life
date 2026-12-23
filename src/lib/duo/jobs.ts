import { CHECK_ID, CHECK_KIND, cleanCheckState } from "../checklist";
import { db } from "../db";
import { putEntry } from "../entries";
import { t, type Key } from "../i18n";
import { sharedJobs, toBring, toKeep, type Job, type Who } from "../jobs";
import { later, meOf, peekDuo, themOf, type State } from "./store";
import type { JobRow, Lang } from "./types";

export const jobName = (j: Pick<Job, "id" | "title">, lang: Lang): string => j.title ?? t(lang, `ck.${j.id}` as Key);

/** Whether this phone reads the shared list. Whoever stays after an unpairing keeps it. */
export const jobsShared = (s: State): boolean => s.phase === "paired" || (s.phase === "alone" && s.jobs.length > 0);

export type JobPatch = { title?: string; who?: Who; day?: string; done?: boolean; gone?: boolean };
/** Changes a job on both phones, now or when there's a signal. The other one is told only of a job that's new to them or finished. */
export async function putJob(j: Pick<Job, "id" | "title">, p: JobPatch, quiet = false): Promise<void> {
  const s = peekDuo(), them = themOf(s), seat = meOf(s)?.seat ?? 0;
  const now = new Date().toISOString();
  const was: JobRow = s.jobs.find((x) => x.id === j.id) ?? { id: j.id, title: j.title, who: null, day: null, done_at: null, done_by: null, gone_at: null };
  const row: JobRow = {
    ...was,
    title: j.title === null ? null : (p.title ?? was.title),
    who: p.who === undefined ? was.who : (String(p.who) as JobRow["who"]),
    day: p.day ?? was.day,
    ...(p.done === undefined ? null : p.done ? { done_at: was.done_at ?? now, done_by: was.done_by ?? seat } : { done_at: null, done_by: null }),
    ...(p.gone === undefined ? null : { gone_at: p.gone ? now : null }),
  };
  const say = quiet || !them ? null : jobName({ id: j.id, title: p.title ?? j.title }, them.lang);
  await later("job_put", { p_id: j.id, p: { ...p, ...(p.who === undefined ? null : { who: String(p.who) }) }, p_say: say }, ["jobs"], { jobs: [...s.jobs.filter((x) => x.id !== j.id), row] });
}

let bringing = false;
/** The list this phone kept for itself goes into the shared one, once for each pair. */
export async function bringJobs(): Promise<void> {
  const s = peekDuo(), couple = s.couple?.id;
  if (bringing || s.phase !== "paired" || !couple) return;
  bringing = true;
  try {
    const e = await db.entries.get(CHECK_ID);
    if (!e || e.deleted || e.data.brought === couple) return;
    const { done, own } = toBring(cleanCheckState(e.data));
    if (done.length || own.length) await later("jobs_bring", { p_done: done, p_own: own }, ["jobs"], {});
    await putEntry({ id: CHECK_ID, kind: CHECK_KIND, day: null, data: { ...e.data, brought: couple } });
  } finally {
    bringing = false;
  }
}

/** Before unpairing: my jobs and the ones for both go back to being this phone's own list. */
export async function keepJobs(wedding: string | null): Promise<void> {
  const s = peekDuo(), me = meOf(s);
  if (!me || !wedding || !jobsShared(s)) return;
  await putEntry({ id: CHECK_ID, kind: CHECK_KIND, day: null, data: toKeep(sharedJobs(s.jobs, s.members, wedding), me.seat) as unknown as Record<string, unknown> });
}

/** Ticks a job on the list a phone keeps for itself, before there are two. */
export async function tickOwn(id: string): Promise<void> {
  const state = cleanCheckState((await db.entries.get(CHECK_ID))?.data);
  if (!state.done.includes(id)) await putEntry({ id: CHECK_ID, kind: CHECK_KIND, day: null, data: { ...state, done: [...state.done, id] } });
}
