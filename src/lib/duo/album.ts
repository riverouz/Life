import { useSyncExternalStore } from "react";
import { todayIn, type Day } from "../dates";
import type { Stroke } from "./games/words";
import { duoClient } from "./client";
import { peekDuo, shelf } from "./store";
import type { MealSlot, Part, Reveal } from "./types";

/**
 * What the two have made, by day: plates and answers that opened, and drawings whose word is out.
 * It only ever reads what the server lets both of them see, so nothing sealed can turn up here.
 */
export type Meal = { id: string; slot: MealSlot; day: Day; parts: Part[] };
export type Answer = { id: string; day: Day; parts: Part[] };
export type Drawing = { id: string; at: string; by: string; word: string; strokes: Stroke[] };
export type AlbumDay = { day: Day; meals: Meal[]; answer: Answer | null; drawings: Drawing[] };

const ORDER: Record<string, number> = { breakfast: 0, lunch: 1, dinner: 2, snack: 3 };

export function albumDays(reveals: readonly Reveal[], parts: readonly Part[], drawings: readonly Drawing[], tz: string): AlbumDay[] {
  const by = new Map<Day, AlbumDay>();
  const on = (day: Day) => {
    const d = by.get(day) ?? { day, meals: [], answer: null, drawings: [] };
    by.set(day, d);
    return d;
  };
  const of = new Map<string, Part[]>();
  for (const p of parts) of.set(p.reveal_id, [...(of.get(p.reveal_id) ?? []), p]);
  const seen = new Set<string>();
  for (const r of reveals) {
    if (!r.opened_at || seen.has(r.id)) continue;
    seen.add(r.id);
    const two = of.get(r.id) ?? [];
    if (r.kind === "meal" && two.some((p) => p.photo)) on(r.day).meals.push({ id: r.id, day: r.day, slot: r.slot as MealSlot, parts: two });
    if (r.kind === "question" && two.some((p) => p.body)) on(r.day).answer = { id: r.id, day: r.day, parts: two };
  }
  for (const d of drawings) on(todayIn(tz, new Date(d.at))).drawings.push(d);
  for (const d of by.values()) {
    d.meals.sort((a, b) => (ORDER[a.slot] ?? 9) - (ORDER[b.slot] ?? 9));
    d.drawings.sort((a, b) => a.at.localeCompare(b.at));
  }
  return [...by.values()].sort((a, b) => b.day.localeCompare(a.day));
}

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
type More = { reveals: Reveal[]; parts: Part[]; drawings: Drawing[]; end: boolean; inkEnd: boolean; ready: boolean };
const NONE: More = { reveals: [], parts: [], drawings: [], end: false, inkEnd: false, ready: false };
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
      if (kept.length) put({ drawings: kept, ready: true });
    }
    try {
      const got = await readInk(null);
      const ids = new Set(got.list.map((d) => d.id));
      const all = [...got.list, ...more.drawings.filter((d) => !ids.has(d.id))];
      inkFrom ??= got.oldest;
      put({ drawings: all, ready: true, inkEnd: more.inkEnd || got.rows < INK_PAGE });
      void shelf.put("drawings", got.list);
    } catch {
      put({ ready: true });
    }
  })().finally(() => {
    busy = null;
  }));
}

/** One page further back. */
export function olderAlbum(): Promise<void> {
  if (more.end && more.inkEnd) return Promise.resolve();
  return (busy ??= (async () => {
    try {
      const sb = await duoClient();
      const known = [...peekDuo().reveals, ...more.reveals];
      const oldest = known.reduce<string | null>((a, r) => (!a || r.created_at < a ? r.created_at : a), null);
      const [older, ink] = await Promise.all([
        more.end || !oldest ? null : sb.from("duo_reveals").select("id,kind,day,slot,done,opened_at,created_at").not("opened_at", "is", null).lt("created_at", oldest).order("created_at", { ascending: false }).limit(PAGE),
        more.inkEnd || !inkFrom ? null : readInk(inkFrom),
      ]);
      if (older?.error) throw older.error;
      const rows = (older?.data ?? []) as Reveal[];
      const parts = rows.length ? await sb.from("duo_reveal_parts").select("reveal_id,user_id,photo,body,at").in("reveal_id", rows.map((r) => r.id)) : null;
      if (parts?.error) throw parts.error;
      if (ink?.oldest) inkFrom = ink.oldest;
      put({
        reveals: [...more.reveals, ...rows], parts: [...more.parts, ...((parts?.data ?? []) as Part[])], end: more.end || rows.length < PAGE,
        drawings: [...more.drawings, ...(ink?.list ?? [])], inkEnd: more.inkEnd || !ink || ink.rows < INK_PAGE,
      });
    } catch {
      // No signal: scrolling back again tries again.
    }
  })().finally(() => {
    busy = null;
  }));
}
