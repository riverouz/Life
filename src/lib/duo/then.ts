import { addDays, type Day } from "../dates";
import type { Word } from "./copy";
import { monthsOn } from "./marks";
import { postsBetween, shelf } from "./store";
import type { Post } from "./types";

/** The days worth looking back at from today, the furthest first. */
export function backThen(today: Day): { k: Word; n: number; day: Day }[] {
  const years = [5, 4, 3, 2, 1].map((n) => ({ k: (n === 1 ? "then.year" : n === 2 ? "then.year2" : "then.years") as Word, n, day: monthsOn(today, -12 * n) }));
  return [...years, { k: "then.half" as Word, n: 6, day: monthsOn(today, -6) }, { k: "then.100" as Word, n: 100, day: addDays(today, -100) }, { k: "then.month" as Word, n: 1, day: monthsOn(today, -1) }];
}

/** What says most about a day: a photo they kept, any photo, words they kept, else the longest thing said. */
export function best(posts: readonly Post[]): Post | null {
  const weigh = (p: Post) => (p.meta.kept ? 1000 : 0) + (p.kind === "photo" && p.photo ? 600 : 0) + Math.min(240, p.body?.trim().length ?? 0);
  // A link, a pick or a card of the app's own says little by itself.
  const fit = posts.filter((p) => !p.gone_at && (p.photo || (p.body && p.body.trim().length > 7 && !/https?:\/\//i.test(p.body))));
  return fit.reduce<Post | null>((a, p) => (a === null || weigh(p) > weigh(a) ? p : a), null);
}

export type Then = { on: Day; k: Word; n: number; post: Post } | null;
/** Asked once a day; the answer stays on the phone. */
export async function thenOf(today: Day): Promise<Then> {
  const kept = await shelf.get<{ on: Day; got: Then }>("then");
  if (kept?.on === today) return kept.got;
  let got: Then = null;
  for (const x of backThen(today)) {
    const from = new Date(`${x.day}T04:00:00`), to = new Date(`${addDays(x.day, 1)}T04:00:00`);
    const post = best(await postsBetween(from.toISOString(), to.toISOString()));
    if (post) { got = { on: today, k: x.k, n: x.n, post }; break; }
  }
  await shelf.put("then", { on: today, got });
  return got;
}

/** The chat in numbers, everything by seat. */
type Two = [number, number];
export type Numbers = { since: string | null; all: Two; photos: Two; voice: Two; faces: Two; first: Two; late: Two; days: number; best: { day: Day; n: number } | null; run: number; hour: number | null; kept: number; emoji: [[string, number][], [string, number][]] };
/** The server counts signs one by one, so an old one such as ❤ comes back without what gives it its colour. */
export const inColour = (e: string): string => (/^[\u2600-\u2bff]$/.test(e) ? `${e}\ufe0f` : e);
