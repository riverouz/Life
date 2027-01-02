import { localDay } from "../dates";
import type { Member, Post } from "./types";

/** What the chat works out from its messages, without a screen: runs, who has read what, and what a message is made of. */

const at = (p: Pick<Post, "created_at">) => Date.parse(p.created_at);
export const EVENTS: ReadonlySet<Post["kind"]> = new Set(["reveal", "duel", "goal", "game"]);
/** Longer than this between two messages and the second one starts a new thought. */
export const PAUSE = 10 * 60_000;

/** Two messages that belong together: the same person, one right after the other. */
export const together = (a: Post | undefined, b: Post | undefined): boolean =>
  !!a && !!b && a.author === b.author && !EVENTS.has(a.kind) && !EVENTS.has(b.kind) && at(b) - at(a) < PAUSE && localDay(a.created_at) === localDay(b.created_at);

/** Photos sent in one go stand together: this close to each other, and only the first may say something. */
const GO = 2 * 60_000;
export type Row = { p: Post; /** The photos that came along with it. */ more: Post[]; prev?: Post; next?: Post };
const NONE: Post[] = [];
/** The chat in rows: one for each message, and one for each handful of photos. */
export function rowsOf(posts: readonly Post[]): Row[] {
  const rows: Row[] = [];
  const shot = (p: Post) => p.kind === "photo" && !p.gone_at;
  for (let i = 0; i < posts.length; ) {
    const p = posts[i];
    let n = i + 1;
    if (shot(p)) while (n < posts.length && shot(posts[n]) && !posts[n].body && !posts[n].reply_to && together(posts[n - 1], posts[n]) && at(posts[n]) - at(posts[n - 1]) < GO) n++;
    rows.push({ p, more: n > i + 1 ? posts.slice(i + 1, n) : NONE, prev: posts[i - 1], next: posts[n] });
    i = n;
  }
  return rows;
}

/** The rows from `skip` on, a day at a time, so each day can keep its name in sight. */
export function byDay(rows: readonly Row[], skip = 0): { day: string; rows: Row[] }[] {
  const out: { day: string; rows: Row[] }[] = [];
  for (const row of rows.slice(skip)) {
    const day = localDay(row.p.created_at), last = out[out.length - 1];
    if (last?.day === day) last.rows.push(row);
    else out.push({ day, rows: [row] });
  }
  return out;
}
/** Longer than this without a word, and the time is worth saying. */
export const QUIET = 40 * 60_000;
/** Whether the time stands under this message: at the end of a talk, not under every line of it. */
export const timed = (end: Post, next: Post | undefined): boolean => !next || at(next) - at(end) > QUIET || localDay(next.created_at) !== localDay(end.created_at);

/** The last message of mine that they have seen. Theirs stands beside it. */
export function lastRead(posts: readonly Post[], me: string | null, them: Pick<Member, "read_at"> | undefined): string | null {
  const to = them?.read_at ? Date.parse(them.read_at) : 0;
  if (!to) return null;
  for (let i = posts.length - 1; i >= 0; i--) {
    const p = posts[i];
    if (p.author === me && !p.waiting && !p.gone_at && !EVENTS.has(p.kind) && at(p) <= to) return p.id;
  }
  return null;
}

/** The first message from them that came in after `from`. Null when nothing was read here before: then all of it is new. */
export function firstNew(posts: readonly Post[], me: string | null, from: string): string | null {
  if (!from) return null;
  const fromMs = Date.parse(from);
  if (!Number.isFinite(fromMs)) return null;
  return posts.find((p) => p.author !== null && p.author !== me && !p.gone_at && !EVENTS.has(p.kind) && at(p) > fromMs)?.id ?? null;
}

const DAY = 86_400_000;
/** The server allows a day; a minute less here, so what this offers is never refused. */
export const canEdit = (p: Post, me: string | null, now: number): boolean => {
  const ts = at(p);
  return p.kind === "text" && p.author === me && !p.gone_at && !p.meta.night && Number.isFinite(now) && Number.isFinite(ts) && now - ts < DAY - 60_000;
};
export const canKeep = (p: Post): boolean => !p.gone_at && !EVENTS.has(p.kind);

const EMOJI = /^(?:\p{Extended_Pictographic}|\p{Regional_Indicator}{2}|[#*0-9]\ufe0f?\u20e3)/u;
/** Up to three emoji and nothing else are a picture, not a line of text. 0 when there's anything more. */
export function onlyEmoji(text: string | null): number {
  const s = text?.replace(/\s+/g, "") ?? "";
  if (!s || s.length > 40) return 0;
  const parts = typeof Intl !== "undefined" && "Segmenter" in Intl ? [...new Intl.Segmenter("en", { granularity: "grapheme" }).segment(s)].map((x) => x.segment) : [...s];
  return parts.length <= 3 && parts.every((x) => EMOJI.test(x)) ? parts.length : 0;
}

export type Piece = { text: string; href?: string };
const LINK = /\b(?:https?:\/\/|www\.)[^\s<>"'،؛]+/gi;
/** Splits a message at its web addresses. The full stop or bracket after one isn't part of it. */
export function pieces(text: string): Piece[] {
  const out: Piece[] = [];
  let from = 0;
  for (const m of text.matchAll(LINK)) {
    let link = m[0].replace(/[.,!?:;؟…]+$/, "");
    while (link.endsWith(")") && !link.includes("(")) link = link.slice(0, -1);
    if (link.length < 7) continue;
    if (m.index > from) out.push({ text: text.slice(from, m.index) });
    out.push({ text: link, href: /^www\./i.test(link) ? `https://${link}` : link });
    from = m.index + link.length;
  }
  if (from < text.length) out.push({ text: text.slice(from) });
  return out;
}

const SAME: Record<string, string> = { "أ": "ا", "إ": "ا", "آ": "ا", "ٱ": "ا", "ى": "ي", "ة": "ه" };
const SILENT = /[\u064b-\u065f\u0670\u0640]/;
/** Arabic the way people type it: أ and ا, ى and ي, ة and ه are the same, and vowel marks don't count. */
export function fold(text: string): { text: string; at: number[] } {
  let out = "";
  const from: number[] = [];
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (SILENT.test(c)) continue;
    const low = (SAME[c] ?? c).toLowerCase();
    out += low.length === 1 ? low : c;
    from.push(i);
  }
  return { text: out, at: from };
}
/** Where `q` stands in `text`, for showing it. */
export function findIn(text: string, q: string): [number, number] | null {
  const t = fold(text), want = fold(q.trim()).text, i = want ? t.text.indexOf(want) : -1;
  return i < 0 ? null : [t.at[i], (t.at[i + want.length] ?? text.length)];
}
/** The same question for the server, a little too generous: `findIn` has the last word. */
export const likeOf = (q: string): string => `%${q.trim().replace(/[\\%_]/g, "\\$&").replace(/[اأإآٱىيةه]/g, "_").replace(new RegExp(SILENT, "g"), "")}%`;

export type Magic = "love" | "party" | "night";
/** Some words deserve more than a bubble. */
export function magicOf(text: string | null): Magic | null {
  if (!text || text.length > 160) return null;
  const s = fold(text).text;
  if (/\b(?:i )?love (?:you|u|ya)\b|\bmiss (?:you|u)\b|\bily\b|[❤😍🥰😘💕💖💘💋]/u.test(s) || /(?:^|\s)(?:و?[اب]?احبك|بحبك|احبج|اعشقك|اعشقج|يا عمري|يا روحي|يا قلبي|فدوه|مشتاق(?:ه)?|اشتقت(?:ل?ك| لك| لج)?)/.test(s)) return "love";
  if (/\bcongrat|\bhooray\b|\byay\b|\banniversary\b|\beid\b|\bramadan\b|[🎉🥳🎊🌙]/u.test(s) || /مبروك|تهانينا|عيد مبارك|رمضان كريم|كل عام وانت|كل سنه وانت/.test(s)) return "party";
  if (/\bgood ?night\b|\bsweet dreams\b|\bgn\b/u.test(s) || /تصبح(?:ين|ون)? علي? ?خير|احلام سعيده|نوم العوافي/.test(s)) return "night";
  return null;
}
