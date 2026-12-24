import { TASK_KIND, type Task } from "./brainDump";
import type { Day } from "./dates";
import { putEntry } from "./entries";

/** Things to do once: they lie among the day's habits on Home, and are written down in the evening or under أنا. */
export const putTask = (x: Omit<Task, "id" | "done"> & { id?: string; done?: boolean }) =>
  putEntry({ id: x.id, kind: TASK_KIND, day: x.day as Day, data: { title: x.title, emoji: x.emoji, time: x.time, done: x.done ?? false } });
export const tickTask = (x: Task) => putTask({ ...x, done: !x.done });
