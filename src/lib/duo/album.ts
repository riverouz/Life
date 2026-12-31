import { useSyncExternalStore } from "react";
import { addDays, todayIn, type Day } from "../dates";
import type { Stroke } from "./games/words";
import { duoClient } from "./client";
import { peekDuo, shelf } from "./store";
import type { Stamp } from "./stamps";
import type { Goal, Mark, MealSlot, Part, Reveal } from "./types";

/**
 * What the two have made, by day: plates and answers that opened, and drawings whose word is out.
 * It only ever reads what the server lets both of them see, so nothing sealed can turn up here.
 */
export type Meal = { id: string; slot: MealSlot; day: Day; parts: Part[] };
export type Answer = { id: string; day: Day; parts: Part[] };
export type Drawing = { id: string; at: string; by: string; word: string; strokes: Stroke[] };
/** A photo from the chat. These join only while both of them want that. */
export type ChatPhoto = { id: string; at: string; by: string | null; path: string };
export type AlbumDay = { day: Day; meals: Meal[]; answer: Answer | null; drawings: Drawing[]; photos: ChatPhoto[]; lines: Mark[]; hearts: number; /** Goals the two reached on it. */ stamps: Goal[] };
export type Extra = { chat?: readonly ChatPhoto[]; marks?: readonly Mark[]; stamps?: readonly Stamp[] };

const ORDER: Record<string, number> = { breakfast: 0, lunch: 1, dinner: 2, snack: 3 };

/** Parse an ISO timestamp into a local Day safely, returning null when invalid. */
export function safeAlbumDay(tz: string, at: string): Day | null {
  const ms = Date.parse(at);
  if (!Number.isFinite(ms)) return null;
  try { return todayIn(tz, new Date(ms)); }
  catch { return null; }
}

/** Keep the first entry per id while preserving order. */
export function dedupeById<T extends { id: string }>(items: readonly T[]): T[] {
  const seen = new Set<string>();
  const out: T[] = [];
  for (const item of items) {
    if (seen.has(item.id)) continue;
    seen.add(item.id);
    out.push(item);
  }
  return out;
}

export function albumDays(reveals: readonly Reveal[], parts: readonly Part[], drawings: readonly Drawing[], tz: string, { chat = [], marks = [], stamps = [] }: Extra = {}): AlbumDay[] {
  const by = new Map<Day, AlbumDay>();
  const on = (day: Day) => {
    const d = by.get(day) ?? { day, meals: [], answer: null, drawings: [], photos: [], lines: [], hearts: 0, stamps: [] };
    by.set(day, d);
    return d;
  };
  const of = new Map<string, Part[]>();
  for (const p of parts) of.set(p.reveal_id, [...(of.get(p.reveal_id) ?? []), p]);
  const seen = new Set<string>();
  for (const r of reveals) {
    if (!(r.opened_at || r.eaten_at) || seen.has(r.id)) continue;
    seen.add(r.id);
    const two = of.get(r.id) ?? [];
    if (r.kind === "meal" && two.some((p) => p.photo)) on(r.day).meals.push({ id: r.id, day: r.day, slot: r.slot as MealSlot, parts: two });
    if (r.kind === "question" && two.some((p) => p.body)) on(r.day).answer = { id: r.id, day: r.day, parts: two };
  }
  for (const d of drawings) {
    const day = safeAlbumDay(tz, d.at);
    if (day) on(day).drawings.push(d);
  }
  for (const p of chat) {
    const day = safeAlbumDay(tz, p.at);
    if (day) on(day).photos.push(p);
  }
  for (const m of marks) {
    if (m.line) on(m.day).lines.push(m);
    if (m.heart) on(m.day).hearts++;
  }
  for (const x of stamps) on(x.day).stamps.push(x.goal);
  for (const d of by.values()) {
    d.meals.sort((a, b) => (ORDER[a.slot] ?? 9) - (ORDER[b.slot] ?? 9));
    d.drawings.sort((a, b) => a.at.localeCompare(b.at));
    d.photos.sort((a, b) => a.at.localeCompare(b.at));
  }
  return [...by.values()].sort((a, b) => b.day.localeCompare(a.day));
}

/** The days with a heart, the ones both of them chose first. */
export const bestDays = (days: readonly AlbumDay[]) => days.filter((d) => d.hearts).sort((a, b) => b.hearts - a.hearts || b.day.localeCompare(a.day));

type SealRow = { game_id: string; round: number; user_id: string; body: string };
type InkRow = { game_id: string; user_id: string | null; at: string; round: number | null; strokes: Stroke[] | null };
/** A drawing joins the album once its word is open, and only if the one who had the word drew it. */
export function drawingsFrom(ink: readonly InkRow[], seals: readonly SealRow[]): Drawing[] {
  const word = new Map(seals.map((s) => [`${s.game_id}|${s.round}|${s.user_id}`, s.body]));
  const out = new Map<string, Drawing>();
  for (const m of [...ink].sort((a, b) => a.at.localeCompare(b.at))) {
    const body = word.get(`${m.game_id}|${m.round}|${m.user_id}`);
    const id = `${m.game_id}|${m.round}`;
    if (!body || !m.user_id || !Array.isArray(m.strokes) || !m.strokes.length || out.has(id)) continue;
    out.set(id, { id, at: m.at, by: m.user_id, word: body, strokes: m.strokes });
  }
  return [...out.values()];
}

// ------------------------------------------------------------------ what the shared state doesn't already hold
type More = { reveals: Reveal[]; parts: Part[]; drawings: Drawing[]; chat: ChatPhoto[]; end: boolean; inkEnd: boolean; chatEnd: boolean; ready: boolean };
const NONE: More = { reveals: [], parts: [], drawings: [], chat: [], end: false, inkEnd: false, chatEnd: false, ready: false };
let more = NONE;
let forCouple: string | null = null;
const subs = new Set<() => void>();
const put = (patch: Partial<More>) => {
  more = { ...more, ...patch };
  subs.forEach((f) => f());
};
export const useMore = (): More =>
  useSyncExternalStore((f) => (subs.add(f), () => void subs.delete(f)), () => more, () => NONE);

const INK_PAGE = 24;
const PAGE = 60;
async function readInk(before: string | null): Promise<{ list: Drawing[]; rows: number; oldest: string | null }> {
  const sb = await duoClient();
  let q = sb.from("duo_moves").select("game_id,user_id,at,round:move->round,strokes:move->strokes").not("move->strokes", "is", null).order("at", { ascending: false }).limit(INK_PAGE);
  if (before) q = q.lt("at", before);
  const { data, error } = await q;
  if (error) throw error;
  const ink = data as unknown as InkRow[];
  if (!ink.length) return { list: [], rows: 0, oldest: null };
  const open = await sb.from("duo_seals").select("game_id,round,user_id,body").not("opened_at", "is", null).in("game_id", [...new Set(ink.map((m) => m.game_id))]);
  if (open.error) throw open.error;
  return { list: drawingsFrom(ink, open.data as SealRow[]), rows: ink.length, oldest: ink[ink.length - 1].at };
}

const CHAT_PAGE = 40;
/** Chat photos join only once both have said yes, and leave with either one's no. */
export const chatJoined = () => new Set(peekDuo().chatYes).size === 2;
async function readChat(before: string | null): Promise<ChatPhoto[]> {
  const sb = await duoClient();
  let q = sb.from("duo_posts").select("id,at:created_at,by:author,path:photo").eq("kind", "photo").is("gone_at", null).not("photo", "is", null).order("created_at", { ascending: false }).limit(CHAT_PAGE);
  if (before) q = q.lt("created_at", before);
  const { data, error } = await q;
  if (error) throw error;
  return data as unknown as ChatPhoto[];
}

let busy: Promise<void> | null = null;
let inkFrom: string | null = null;
/** The newest drawings, and what this phone kept of them for when there's no signal. */
export function openAlbum(): Promise<void> {
  const couple = peekDuo().couple?.id ?? null;
  if (couple !== forCouple) {
    more = NONE;
    inkFrom = null;
    forCouple = couple;
  }
  if (!couple) return Promise.resolve();
  return (busy ??= (async () => {
    if (!more.ready) {
      const kept = (await shelf.get<Drawing[]>("drawings")) ?? [];
      const pics = chatJoined() ? ((await shelf.get<ChatPhoto[]>("chat-photos")) ?? []) : [];
      if (kept.length || pics.length) put({ drawings: kept, chat: pics, ready: true });
    }
    try {
      const [got, pics] = await Promise.all([readInk(null), chatJoined() ? readChat(null) : null]);
      const ids = new Set(got.list.map((d) => d.id));
      const all = [...got.list, ...more.drawings.filter((d) => !ids.has(d.id))];
      inkFrom ??= got.oldest;
      // A photo taken back in the chat is gone from the newest page, so that page replaces what was there.
      const last = pics?.length === CHAT_PAGE ? pics[CHAT_PAGE - 1].at : null;
      const chat = pics ? [...pics, ...(last ? more.chat.filter((p) => p.at < last) : [])] : [];
      put({ drawings: all, chat, ready: true, inkEnd: more.inkEnd || got.rows < INK_PAGE, chatEnd: !pics || !last || more.chatEnd });
      void shelf.put("drawings", got.list);
      void shelf.put("chat-photos", pics ?? []);
    } catch {
      put({ ready: true });
    }
  })().finally(() => {
    busy = null;
  }));
}

export const allRead = (m: Pick<More, "end" | "inkEnd" | "chatEnd">) => m.end && m.inkEnd && m.chatEnd;
/** One page further back. */
export function olderAlbum(): Promise<void> {
  if (allRead(more)) return Promise.resolve();
  return (busy ??= (async () => {
    try {
      const sb = await duoClient();
      const known = [...peekDuo().reveals, ...more.reveals];
      const oldest = known.reduce<string | null>((a, r) => (!a || r.created_at < a ? r.created_at : a), null);
      const lastPic = more.chat.at(-1)?.at;
      const [older, ink, pics] = await Promise.all([
        more.end || !oldest ? null : sb.from("duo_reveals").select("id,kind,day,slot,done,opened_at,eaten_at,created_at").or("opened_at.not.is.null,eaten_at.not.is.null").lt("created_at", oldest).order("created_at", { ascending: false }).limit(PAGE),
        more.inkEnd || !inkFrom ? null : readInk(inkFrom),
        more.chatEnd || !lastPic ? null : readChat(lastPic),
      ]);
      if (older?.error) throw older.error;
      const rows = (older?.data ?? []) as Reveal[];
      const parts = rows.length ? await sb.from("duo_reveal_parts").select("reveal_id,user_id,photo,body,at").in("reveal_id", rows.map((r) => r.id)) : null;
      if (parts?.error) throw parts.error;
      if (ink?.oldest) inkFrom = ink.oldest;
      put({
        reveals: dedupeById([...more.reveals, ...rows]),
        parts: [...more.parts, ...((parts?.data ?? []) as Part[])],
        end: more.end || rows.length < PAGE,
        drawings: dedupeById([...more.drawings, ...(ink?.list ?? [])]),
        inkEnd: more.inkEnd || !ink || ink.rows < INK_PAGE,
        chat: dedupeById([...more.chat, ...(pics ?? [])]),
        chatEnd: more.chatEnd || !pics || pics.length < CHAT_PAGE,
      });
    } catch {
      // No signal: scrolling back again tries again.
    }
  })().finally(() => {
    busy = null;
  }));
}

/** Reads back until a day is covered, or to the very beginning. Says whether it got there. */
export async function reachBack(day: Day | null): Promise<boolean> {
  await openAlbum();
  const past = day ? addDays(day, -1) : "";
  const passed = (end: boolean, at: string | null | undefined) => end || (!!at && at.slice(0, 10) < past);
  for (;;) {
    const known = [...peekDuo().reveals, ...more.reveals].reduce<string | null>((a, r) => (!a || r.created_at < a ? r.created_at : a), null);
    if (passed(more.end || !known, known) && passed(more.inkEnd, inkFrom) && passed(more.chatEnd, more.chat.at(-1)?.at)) return true;
    const before = more;
    await olderAlbum();
    if (more === before) return false;
  }
}
/** The same picture the screens read, for the book. */
export const peekMore = () => more;
