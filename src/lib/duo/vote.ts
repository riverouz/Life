import { DuoError } from "./client";
import { later, meOf, peekDuo, refresh, upload } from "./store";
import type { Vote } from "./types";

/** Hall A or hall B: both pick in secret, and then both picks show at once. */
export type Choice = { text: string; photo?: Blob };
export async function askVote(title: string, choices: Choice[]): Promise<string> {
  const s = peekDuo();
  const id = crypto.randomUUID();
  const options: Vote["options"] = [];
  // The photos go up first; the question must never arrive with holes in it.
  for (const [i, c] of choices.entries()) {
    const p = c.photo ? await upload(c.photo, `${id.slice(0, 23)}-${i}${id.slice(25)}`) : undefined;
    options.push({ ...(c.text.trim() ? { t: c.text.trim().slice(0, 60) } : null), ...(p ? { p } : null) });
  }
  if (options.length < 2) throw new DuoError("other");
  const row: Vote = { id, seat: meOf(s)?.seat ?? 0, title: title.trim(), options, mine: null, theirs: null, theirs_in: false, created_at: new Date().toISOString(), done_at: null };
  await later("vote_new", { p_id: id, p_title: row.title, p_options: options }, ["votes"], { votes: [row, ...s.votes] });
  return id;
}
export function pickVote(v: Vote, i: number): void {
  if (v.done_at || v.mine === i || !Number.isInteger(i) || i < 0 || i >= v.options.length) return;
  void later("vote_put", { p_id: v.id, p_pick: i }, ["votes"], { votes: peekDuo().votes.map((x) => (x.id === v.id ? { ...x, mine: i } : x)) });
}
export function dropVote(v: Vote): void {
  void later("vote_drop", { p_id: v.id }, ["votes"], { votes: peekDuo().votes.filter((x) => x.id !== v.id), posts: peekDuo().posts.filter((p) => p.meta.vote !== v.id) });
  refresh(["votes", "posts"], 1500);
}
/** When the two disagree, the peas settle it: the same way on both phones, and nobody can know it before. */
export function peasPick(v: Vote): number {
  const picks = [v.mine ?? 0, v.theirs ?? 0].sort((a, b) => a - b);
  let h = 7;
  for (const c of v.id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return picks[(h >>> 3) % 2];
}
/** What one of the answers is called when it has only a photo. */
export const letterOf = (i: number): string => "ABCD"[i] ?? "";
export const votesFor = (votes: readonly Vote[]): Vote | undefined => votes.filter((v) => !v.done_at && v.mine === null).sort((a, b) => a.created_at.localeCompare(b.created_at))[0];
