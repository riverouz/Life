import type { Made } from "../cutout/cut";
import { later, meOf, peekDuo, post } from "./store";
import type { Post, Sticker } from "./types";

/**
 * What a sticker message holds. Always a `face`, which is all an older Life knows and what the notification tells;
 * then `pose` for one of the drawn ones, or `own` for one made from a photo. The picture itself is never in the
 * message, only the sticker's id: taken away by who made it, it is gone from every message at once.
 */
export type Sent = { face: string; pose?: string; own?: string };

/** One name for each sticker, so the ones used most can be counted. */
export const keyOf = (m: Record<string, unknown>): string | null =>
  typeof m.own === "string" ? `own:${m.own}` : typeof m.pose === "string" ? `pose:${m.pose}` : typeof m.face === "string" ? m.face : null;

/** What stands ready above the writing line: the ones I send most, then what suits the hour, then the usual ones. */
export function atHand(posts: readonly Post[], me: string | null, usual: readonly string[], hour: number, there: (key: string) => boolean, n = 4): string[] {
  const count = new Map<string, number>();
  for (const p of posts) {
    const k = p.kind === "sticker" && p.author === me && !p.gone_at ? keyOf(p.meta) : null;
    if (k && there(k)) count.set(k, (count.get(k) ?? 0) + 1);
  }
  const often = [...count].sort((a, b) => b[1] - a[1]).map(([k]) => k);
  const now = hour >= 5 && hour < 11 ? ["pose:tea"] : hour >= 21 || hour < 4 ? ["pose:night"] : [];
  return [...new Set([...now, ...often.slice(0, n - 1), ...usual])].slice(0, n);
}

/** Those still there, the newest first. */
export const shown = (all: readonly Sticker[]): Sticker[] => all.filter((x) => !x.gone_at).sort((a, b) => b.at.localeCompare(a.at));
export const MOST = 200;

/** Puts a new one in the tray of both. It works without a signal, too: then it goes up later, before what is sent with it. */
export async function addSticker(made: Made, face: string | null): Promise<string> {
  const id = crypto.randomUUID();
  const row: Sticker = { id, seat: meOf(peekDuo())?.seat ?? 0, photo: `local:${id}`, face, w: made.w, h: made.h, at: new Date().toISOString(), gone_at: null };
  await later("sticker_put", { p_id: id, p_face: face, p_w: made.w, p_h: made.h }, ["stickers"], (s) => ({ stickers: [row, ...s.stickers] }), { id, blob: made.blob });
  return id;
}
/** Only my own. It goes from both phones, also out of the messages it was sent in. */
export const dropSticker = (id: string): Promise<void> => later("sticker_drop", { p_id: id }, ["stickers"], (s) => ({ stickers: s.stickers.map((x) => (x.id === id ? { ...x, gone_at: new Date().toISOString() } : x)) }));

export const sendSticker = (meta: Sent, reply?: string | null): Promise<string> => post({ kind: "sticker", meta, reply });
