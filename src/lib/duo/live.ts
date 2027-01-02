import type { Game, Move, Post, React_ } from "./types";

/**
 * What goes straight from one phone to the other while both have Life open, ahead of the server: a message, a move,
 * a heart. It is shown as it arrives and marked `live`; the server's own row takes its place a moment later,
 * and one the server never had goes away again by itself. An older Life doesn't know these and simply waits.
 */
export const HOLD = 12_000;
const KINDS: ReadonlySet<string> = new Set(["text", "sticker"]);
const ID = /^[0-9a-f-]{36}$/i;
const obj = (x: unknown): Record<string, unknown> => (x && typeof x === "object" && !Array.isArray(x) ? (x as Record<string, unknown>) : {});

/** What is worth sending ahead: something small, without a file. */
export const postLive = (p: Pick<Post, "id" | "kind" | "body" | "meta" | "reply_to">): Record<string, unknown> | null =>
  KINDS.has(p.kind) ? { id: p.id, kind: p.kind, body: p.body, meta: p.meta, reply: p.reply_to } : null;

/** A message as it came in, or null when it isn't one. It carries this phone's own time, so it stands last. */
export function readPost(raw: Record<string, unknown>, from: string, now: number): Post | null {
  const { id, kind, body, reply } = raw;
  if (typeof id !== "string" || !ID.test(id) || typeof kind !== "string" || !KINDS.has(kind)) return null;
  if (kind === "text" && (typeof body !== "string" || !body || body.length > 2000)) return null;
  const safeNow = Number.isFinite(now) ? now : Date.now();
  return { id, author: from, kind: kind as Post["kind"], body: typeof body === "string" ? body : null, photo: null, meta: obj(raw.meta), reply_to: typeof reply === "string" && ID.test(reply) ? reply : null, created_at: new Date(safeNow).toISOString(), gone_at: null, live: safeNow };
}

/** The server's messages, with the ones it doesn't have yet behind them: mine on their way out, and theirs that ran ahead. */
export function withLive(rows: Post[], here: readonly Post[], now: number): Post[] {
  const safeNow = Number.isFinite(now) ? now : Date.now();
  const known = new Set(rows.map((r) => r.id));
  return [...rows, ...here.filter((p) => !known.has(p.id) && (p.waiting || (p.live !== undefined && safeNow - p.live < HOLD)))];
}

/** Their move, when it is the very next one of a game that is still on. */
export function readMove(raw: Record<string, unknown>, from: string, games: readonly Game[], moves: readonly Move[], now: number): Move | null {
  const g = games.find((x) => x.id === raw.game), move = obj(raw.move);
  if (!g || g.over_at || "sys" in move || !Object.keys(move).length || typeof raw.n !== "number" || !Number.isInteger(raw.n)) return null;
  const safeNow = Number.isFinite(now) ? now : Date.now();
  return raw.n === moves.filter((m) => m.game_id === g.id).length ? { game_id: g.id, n: raw.n, user_id: from, move, at: new Date(safeNow).toISOString(), live: safeNow } : null;
}
export function movesWithLive(rows: Move[], here: readonly Move[], now: number): Move[] {
  const safeNow = Number.isFinite(now) ? now : Date.now();
  const known = new Set(rows.map((m) => `${m.game_id} ${m.n}`));
  const ahead = here.filter((m) => m.live !== undefined && safeNow - m.live < HOLD && !known.has(`${m.game_id} ${m.n}`));
  return ahead.length ? [...ahead, ...rows] : rows;
}

export function reactLive(raw: Record<string, unknown>, from: string, here: React_[]): React_[] {
  if (typeof raw.post !== "string" || !ID.test(raw.post)) return here;
  const rest = here.filter((r) => !(r.post_id === raw.post && r.user_id === from));
  return typeof raw.face === "string" && raw.face.length > 0 && raw.face.length <= 16 ? [{ post_id: raw.post, user_id: from, face: raw.face }, ...rest] : rest;
}
