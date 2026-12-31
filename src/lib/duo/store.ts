import Dexie, { type Table } from "dexie";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { localDay } from "../dates";
import { clearDrafts } from "../drafts";
import { DuoError, duoClient, phoneAccount, rpc, signedInBefore } from "./client";
import { quizGames } from "./know";
import { stripGames } from "./lines";
import { movesWithLive, postLive, reactLive, readMove, readPost, withLive } from "./live";
import { EMPTY, type Lang, type Member, type Post, type PostKind, type Role, type Tables, type Wear } from "./types";

/**
 * Everything the two share, held in memory and copied to this phone, so the app opens
 * at once and still reads with no signal. The server only says "this table moved";
 * the phone then reads the rows it's allowed to see.
 */
export type Phase = "loading" | "none" | "alone" | "paired";
export type State = Tables & {
  phase: Phase;
  me: string | null;
  /** The last read reached the server. */
  online: boolean;
  /** The partner has the app open right now, and what they're doing in it. */
  here: { on: boolean; typing: boolean; place: string | null; /** More than words is on its way: a photo going up, or a voice being recorded. */ doing?: "photo" | "voice" };
};

/** Something for the server that waits here until there is a signal. `fn` is "send" (a chat post) when left out. */
type Outgoing = { id: string; at: number; args: Record<string, unknown>; photo?: Blob; fn?: string; then?: Key[]; tries?: number; failed?: string };
class Cache extends Dexie {
  kv!: Table<{ key: string; value: unknown }, string>;
  outbox!: Table<Outgoing, string>;
  constructor() {
    super("life-duo");
    this.version(1).stores({ kv: "key", outbox: "id, at" });
  }
}
let cache: Cache | null = null;
const disk = () => (cache ??= new Cache());
const readKept = () => disk().kv.get("state").catch(() => undefined);
/** What the two shared last time, asked for while the rest of Life is still loading: Home waits for nothing else. */
let early = typeof window !== "undefined" && typeof indexedDB !== "undefined" ? readKept() : null;

/** Room beside the shared state for something else worth having with no signal. */
export const shelf = {
  get: async <T>(key: string) => (await disk().kv.get(`shelf:${key}`).catch(() => undefined))?.value as T | undefined,
  put: async (key: string, value: unknown) => void (await disk().kv.put({ key: `shelf:${key}`, value }).catch(() => {})),
};

let state: State = { ...EMPTY, phase: "loading", me: null, online: true, here: { on: false, typing: false, place: null } };
const listeners = new Set<() => void>();
export const peekDuo = () => state;
export const subscribeDuo = (fn: () => void) => {
  listeners.add(fn);
  return () => void listeners.delete(fn);
};
function set(patch: Partial<State>) {
  state = { ...state, ...patch };
  listeners.forEach((fn) => fn());
}

/**
 * What was read, made of the rows already here wherever they say the same. Most reads bring nothing new,
 * and then nothing on the screen has to be worked out again. Uses fast shallow comparison before JSON fallback.
 */
function sameRow(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (!a || !b || typeof a !== "object" || typeof b !== "object") return false;
  const x = a as Record<string, unknown>, y = b as Record<string, unknown>;
  const kx = Object.keys(x), ky = Object.keys(y);
  if (kx.length !== ky.length) return false;
  for (const k of kx) {
    const vx = x[k], vy = y[k];
    if (vx === vy) continue;
    if (vx && vy && typeof vx === "object" && typeof vy === "object") {
      if (JSON.stringify(vx) !== JSON.stringify(vy)) return false;
    } else return false;
  }
  return true;
}
function rowId(r: unknown): string | null {
  if (!r || typeof r !== "object") return null;
  const o = r as Record<string, unknown>;
  if (typeof o.id === "string") return o.id;
  if (typeof o.game_id === "string" && typeof o.n === "number") return `${o.game_id}:${o.n}`;
  if (typeof o.post_id === "string" && typeof o.user_id === "string") return `${o.post_id}:${o.user_id}`;
  if (typeof o.user_id === "string" && typeof o.day === "string") return `${o.user_id}:${o.day}`;
  return null;
}
export function asBefore<T>(was: T, now: T): T {
  if (was === now) return was;
  if (Array.isArray(was) && Array.isArray(now)) {
    if (was.length === 0 && now.length === 0) return was;
    if (was.length === now.length && was.every((r, i) => sameRow(r, now[i]))) return was;
    if (!was.length) return now;
    const byKey = new Map<string, unknown>();
    let allKeyed = true;
    for (const r of was) {
      const k = rowId(r);
      if (!k) { allKeyed = false; break; }
      byKey.set(k, r);
    }
    if (allKeyed) {
      return now.map((r) => {
        const k = rowId(r), prev = k ? byKey.get(k) : undefined;
        return prev && sameRow(prev, r) ? prev : r;
      }) as T;
    }
  }
  if (JSON.stringify(was) === JSON.stringify(now)) return was;
  return now;
}

/** Shows a small change at once. The server's own answer replaces it a moment later. */
export const showAtOnce = (patch: Partial<Tables>) => set(patch);

// ------------------------------------------------------------------ reading
type Key = keyof Tables;
const TABLE_KEY: Record<string, Key[]> = {
  duo_couples: ["couple"], duo_members: ["members"], duo_posts: ["posts"], duo_reacts: ["reacts"],
  duo_reveals: ["reveals", "parts", "blooms"], duo_duels: ["duels"], duo_duel_days: ["duelDays"], duo_goals: ["goals"],
  duo_goal_adds: ["adds"], duo_days: ["days"], duo_blooms: ["blooms"], duo_marks: ["marks"], duo_album: ["chatYes"], duo_album_out: ["albumOut"], duo_games: ["games", "blooms"], duo_moves: ["moves", "games"], duo_seals: ["seals"], duo_jobs: ["jobs"],
  duo_nights: ["nights"], duo_cakes: ["cakes", "jobs"], duo_quizzes: ["quizzes", "strips"], duo_votes: ["votes"], duo_things: ["things"],
  duo_habits: ["shared"], duo_habit_days: ["halves"],
};
const ALL = Object.keys(EMPTY) as Key[];
const since = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString();
const POST = "id,author,kind,body,photo,meta,reply_to,created_at,gone_at";
let olderThan: string | null = null; // chat scrolled back further than the first page

/** What a newer Life reads from an older server isn't there yet: that leaves it empty and stops nothing else. */
const missing = (e: unknown) => /^(PGRST20[25]|42P01|42703|42883)$/.test((e as { code?: string })?.code ?? "");

async function read(key: Key): Promise<Partial<Tables>> {
  const sb = await duoClient();
  const get = async <T>(q: PromiseLike<{ data: unknown; error: unknown }>) => {
    const { data, error } = await q;
    if (error) throw error;
    return data as T;
  };
  const none = (e: unknown): [] => { if (missing(e)) return []; throw e; };
  switch (key) {
    case "couple": {
      const some = (cols: string) => get<NonNullable<Tables["couple"]>[]>(sb.from("duo_couples").select(cols));
      return { couple: (await some("id,wedding_on,trip_to,trip_from,trip_till").catch((e) => { if (missing(e)) return some("id,wedding_on"); throw e; }))[0] ?? null };
    }
    case "members": {
      const some = (cols: string) => get<Tables["members"]>(sb.from("duo_members").select(cols));
      const cols = "user_id,seat,name,role,lang,share,seen_at";
      return { members: await some(`${cols},read_at,wear`).catch((e) => { if (missing(e)) return some(cols); throw e; }) };
    }
    case "posts": {
      let q = sb.from("duo_posts").select(POST).order("created_at", { ascending: false });
      q = olderThan ? q.gte("created_at", olderThan).limit(1000) : q.limit(80);
      const rows = (await get<Post[]>(q)).reverse();
      return { posts: withLive(rows, state.posts, Date.now()) };
    }
    case "reacts": return { reacts: await get(sb.from("duo_reacts").select("post_id,user_id,face").order("at", { ascending: false }).limit(600)) };
    case "reveals": {
      const some = <T>(cols: string) => get<T>(sb.from("duo_reveals").select(cols).order("created_at", { ascending: false }).limit(200));
      const cols = "id,kind,day,slot,done,opened_at,created_at";
      return { reveals: await some<Tables["reveals"]>(`${cols},eaten_at`).catch((e) => { if (missing(e)) return some<Tables["reveals"]>(cols); throw e; }) };
    }
    case "parts": return { parts: await get(sb.from("duo_reveal_parts").select("reveal_id,user_id,photo,body,at").order("at", { ascending: false }).limit(400)) };
    case "duels": return { duels: await get(sb.from("duo_duels").select("*").order("created_at", { ascending: false }).limit(30)) };
    case "duelDays": return { duelDays: await get(sb.from("duo_duel_days").select("duel_id,user_id,day,value").order("day", { ascending: false }).limit(420)) };
    case "goals": return { goals: await get(sb.from("duo_goals").select("*").is("gone_at", null).order("created_at", { ascending: false }).limit(300)) };
    case "adds": return { adds: await get(sb.from("duo_goal_adds").select("id,goal_id,user_id,amount,at").order("at", { ascending: false }).limit(1000)) };
    case "days": return { days: await get(sb.from("duo_days").select("user_id,day,data,updated_at").gte("day", localDay(since(35)))) };
    case "blooms": return { blooms: await get(sb.rpc("duo_garden")) };
    case "marks": return { marks: await get(sb.from("duo_marks").select("day,seat,line,heart").order("day", { ascending: false }).limit(1000)) };
    case "chatYes": return { chatYes: (await get<{ chat: number[] }[]>(sb.from("duo_album").select("chat")))[0]?.chat ?? [] };
    case "albumOut": return { albumOut: (await get<{ post_id: string }[]>(sb.from("duo_album_out").select("post_id").limit(1000))).map((x) => x.post_id) };
    case "games": return { games: await get(sb.from("duo_games").select("*").order("created_at", { ascending: false }).limit(120)) };
    case "moves": {
      const rows = await get<Tables["moves"]>(sb.rpc("duo_active_moves")).catch((e) => {
        if (missing(e)) return get<Tables["moves"]>(sb.from("duo_moves").select("game_id,n,user_id,move,at").gte("at", since(14)).order("at", { ascending: false }).limit(900));
        throw e;
      });
      return { moves: movesWithLive(rows, state.moves, Date.now()) };
    }
    case "jobs": return { jobs: await get(sb.from("duo_jobs").select("id,title,who,day,done_at,done_by,gone_at").limit(300)) };
    case "seals": return { seals: await get(sb.from("duo_seals").select("game_id,round,user_id,body,opened_at").limit(500)) };
    case "nights": return { nights: await get<Tables["nights"]>(sb.from("duo_nights").select("night,seat,bed_at,up_at,note_at,post_id").order("night", { ascending: false }).limit(20)).catch(none) };
    case "cakes": return { cakes: await get<Tables["cakes"]>(sb.rpc("duo_cakes")).catch(none) };
    case "votes": return { votes: await get<Tables["votes"]>(sb.rpc("duo_votes")).catch(none) };
    case "letters": return { letters: await get<Tables["letters"]>(sb.rpc("duo_letters")).catch(none) };
    case "things": {
      const some = (cols: string) => get<Tables["things"]>(sb.from("duo_things").select(cols).is("gone_at", null).order("at").limit(400));
      const cols = "id,list,title,note,kind,who,day,done_at,done_by,at";
      return { things: await some(`${cols},clock`).catch((e) => { if (missing(e)) return some(cols); throw e; }).catch(none) };
    }
    case "shared": return { shared: await get<Tables["shared"]>(sb.from("duo_habits").select("id,name,emoji,plan,start,asked_by,yes_at,gone_at,at").order("at").limit(60)).catch(none) };
    case "halves": return { halves: await get<Tables["halves"]>(sb.from("duo_habit_days").select("habit_id,day,seat").order("day", { ascending: false }).limit(1000)).catch(none) };
    case "quizzes": return { quizzes: await get<Tables["quizzes"]>(sb.rpc("duo_quizzes")).catch(none) };
    case "strips": return { strips: await get<Tables["strips"]>(sb.rpc("duo_lines")).catch(none) };
  }
}

/** One game's moves straight from the server, in order. */
export async function readMoves(game: string): Promise<Tables["moves"]> {
  const sb = await duoClient();
  const { data, error } = await sb.from("duo_moves").select("game_id,n,user_id,move,at").eq("game_id", game).order("n");
  if (error) throw new DuoError("offline");
  return data as Tables["moves"];
}

const wanted = new Set<Key>();
let timer: ReturnType<typeof setTimeout> | undefined;
/** When everything was last read, and what may well have moved in the moment before the live line was up. */
let readAll = 0;
const HOT: Key[] = ["members", "posts", "reacts", "reveals", "parts", "games", "moves", "nights"];
let running: Promise<void> | null = null;
let again = false;

export function refresh(keys: Key[] = ALL, wait = 60): void {
  keys.forEach((k) => wanted.add(k));
  clearTimeout(timer);
  timer = setTimeout(() => void pull(), wait);
}

async function pull(): Promise<void> {
  if (running) {
    again = true;
    return running;
  }
  running = (async () => {
    // What is still on its way out isn't on the server yet, so reading it now would take it off the screen.
    const held = new Set((await disk().outbox.toArray().catch(() => [])).flatMap((o) => o.then ?? []));
    const keys = [...wanted].filter((k) => !held.has(k));
    keys.forEach((k) => wanted.delete(k));
    if (!keys.length) return;
    const began = Date.now();
    try {
      const { data } = await (await duoClient()).auth.getSession();
      if (!data.session) throw new DuoError("offline");
      if (state.me !== data.session.user.id) set({ me: data.session.user.id });
      const settled = await Promise.allSettled(keys.map(read));
      const parts: Partial<Tables>[] = [];
      let failed = 0;
      settled.forEach((res, i) => {
        if (res.status === "fulfilled") parts.push(res.value);
        else { failed++; wanted.add(keys[i]); }
      });
      if (!parts.length && failed > 0) throw new DuoError("offline");
      const next = Object.assign({}, ...parts) as Partial<Tables>;
      if (next.posts) void forget(state.posts, next.posts);
      const members = next.members ?? state.members;
      const mine = members.some((m) => m.user_id === state.me);
      // "Who knows who" and "Say it for me" are kept apart from the moves and stand among the games like any other.
      if (next.games || next.quizzes || next.strips || next.members) next.games = [...quizGames(next.quizzes ?? state.quizzes, members), ...stripGames(next.strips ?? state.strips, members), ...(next.games ?? state.games).filter((g) => g.kind !== "know" && g.kind !== "lines")];
      const phase: Phase = !mine ? "none" : members.length > 1 ? "paired" : "alone";
      const news = Object.fromEntries(Object.entries(next).flatMap(([k, v]) => {
        const row = asBefore<unknown>(state[k as Key], v);
        return row === state[k as Key] ? [] : [[k, row]];
      })) as Partial<Tables>;
      const newest = news.posts?.at(-1);
      if (newest && newest.author !== state.me && !state.posts.some((p) => p.id === newest.id)) quiet();
      const moved = Object.keys(news).length > 0 || phase !== state.phase;
      if (moved || !state.online) set({ ...news, online: true, phase });
      if (keys.length === ALL.length) readAll = began;
      if (moved) void save();
    } catch {
      keys.forEach((k) => wanted.add(k)); // kept for the next try
      set({ online: false });
    }
  })().finally(() => {
    running = null;
    if (again) {
      again = false;
      void pull();
    }
  });
  return running;
}

async function save() {
  const { here: _here, online: _online, ...keep } = state;
  void _here;
  void _online;
  await disk().kv.put({ key: "state", value: keep }).catch(() => {});
}

export async function loadOlder(): Promise<boolean> {
  const first = state.posts.find((p) => !p.waiting);
  if (!first) return false;
  const sb = await duoClient();
  const { data } = await sb.from("duo_posts").select("created_at").lt("created_at", first.created_at).order("created_at", { ascending: false }).limit(60);
  if (!data?.length) return false;
  olderThan = data[data.length - 1].created_at as string;
  wanted.add("posts");
  await pull();
  return true;
}

/** Reads a centered window of messages around `id` without pinning `olderThan` to 1,000-row refetches. */
export async function loadAround(id: string, at?: string): Promise<void> {
  if (state.posts.some((p) => p.id === id)) return;
  try {
    const sb = await duoClient();
    const { data, error } = await sb.rpc("duo_posts_around", { p_id: id, p_half: 40 });
    if (error) {
      if (missing(error) && at) return loadBackTo(at);
      return;
    }
    const around = (data as Post[]) ?? [];
    if (!around.length) return;
    const merged = new Map<string, Post>();
    for (const p of state.posts) merged.set(p.id, p);
    for (const p of around) if (!merged.has(p.id)) merged.set(p.id, p);
    set({ posts: [...merged.values()].sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at)) });
  } catch {
    if (at) await loadBackTo(at).catch(() => {});
  }
}

/** Lifetime game tallies across all games (falls back to computing from cached state.games). */
export async function readGameTallies(): Promise<{ kind: string; mine: number; theirs: number; draws: number; total: number; best_meld: number | null }[]> {
  try {
    const sb = await duoClient();
    const { data, error } = await sb.rpc("duo_game_tallies");
    if (!error && Array.isArray(data)) return data;
  } catch {}
  const map = new Map<string, { kind: string; mine: number; theirs: number; draws: number; total: number; best_meld: number | null }>();
  for (const g of state.games) {
    if (!g.over_at) continue;
    const cur = map.get(g.kind) ?? { kind: g.kind, mine: 0, theirs: 0, draws: 0, total: 0, best_meld: null };
    cur.total++;
    if (!g.winner) cur.draws++;
    else if (g.winner === state.me) cur.mine++;
    else cur.theirs++;
    if (g.kind === "meld" && g.moves > 0) cur.best_meld = cur.best_meld == null ? g.moves : Math.min(cur.best_meld, g.moves);
    map.set(g.kind, cur);
  }
  return [...map.values()];
}

/** Reads back as far as the message sent at `at`, so it can be shown where it was said. */
export async function loadBackTo(at: string): Promise<void> {
  const first = state.posts.find((p) => !p.waiting);
  if (first && Date.parse(first.created_at) <= Date.parse(at)) return;
  olderThan = at;
  wanted.add("posts");
  await pull();
}

/** Messages picked out of the whole chat, newest first: by their words, only photos, or the ones kept. */
export async function pickPosts(what: { like: string } | "photo" | "kept", n = 60): Promise<Post[]> {
  const sb = await duoClient();
  const all = sb.from("duo_posts").select(POST).is("gone_at", null);
  const q = what === "photo" ? all.eq("kind", "photo") : what === "kept" ? all.contains("meta", { kept: true }) : all.in("kind", ["text", "photo", "todo", "workout"]).ilike("body", what.like);
  const { data, error } = await q.order("created_at", { ascending: false }).limit(n);
  if (error) throw new DuoError("offline");
  return data as Post[];
}

/** What was said between two moments, oldest first. */
export async function postsBetween(from: string, to: string): Promise<Post[]> {
  const sb = await duoClient();
  const { data, error } = await sb.from("duo_posts").select(POST).is("gone_at", null).in("kind", ["text", "photo"]).gte("created_at", from).lt("created_at", to).order("created_at").limit(200);
  if (error) throw new DuoError("offline");
  return data as Post[];
}

let toldRead = 0;
/** They can see that I got this far. Said once for each new message, and never for an old one. */
export function tellRead(at: string): void {
  const t = Date.parse(at), mine = meOf(state)?.read_at;
  if (!state.online || t <= toldRead || (mine && Date.parse(mine) >= t)) return;
  toldRead = t;
  void rpc("read", { p_at: at }).catch(() => { toldRead = 0; });
}

const change = (id: string, f: (p: Post) => Post) => ({ posts: state.posts.map((p) => (p.id === id ? f(p) : p)) });
export const editPost = (id: string, body: string): Promise<void> => later("edit", { p_id: id, p_body: body }, ["posts"], change(id, (p) => ({ ...p, body, meta: { ...p.meta, edited: true } })));
export const keepPost = (id: string, on: boolean): Promise<void> => later("keep", { p_id: id, p_on: on }, ["posts"], change(id, (p) => ({ ...p, meta: { ...p.meta, kept: on || undefined } })));
export async function pinPost(id: string, on: boolean): Promise<void> {
  set(change(id, (p) => ({ ...p, meta: { ...p.meta, pinned: on || undefined } })));
  try {
    const sb = await duoClient();
    const { error } = await sb.rpc("duo_pin", { p_id: id, p_on: on });
    if (error && missing(error)) {
      await keepPost(id, on);
      return;
    }
    refresh(["posts"], 0);
  } catch {
    await keepPost(id, on).catch(() => {});
  }
}
export async function toggleChecklistItem(id: string, index: number): Promise<void> {
  set(change(id, (p) => {
    const raw = Array.isArray(p.meta.items) ? p.meta.items : [];
    const items = raw.map((it, i) => (i === index && it && typeof it === "object" ? { ...(it as Record<string, unknown>), done: !(it as { done?: boolean }).done } : it));
    return { ...p, meta: { ...p.meta, items } };
  }));
  try {
    const sb = await duoClient();
    const { error } = await sb.rpc("duo_checklist_toggle", { p_id: id, p_index: index });
    if (!error) refresh(["posts"], 0);
  } catch {
    // Graceful local-only fallback if migration isn't applied yet.
  }
}
export const unsendPost = (id: string): Promise<void> => later("unsend", { p_id: id }, ["posts"], change(id, (p) => ({ ...p, gone_at: new Date().toISOString() })));
export function reactTo(id: string, face: string): void {
  const now = state.reacts.find((r) => r.post_id === id && r.user_id === state.me)?.face;
  const rest = state.reacts.filter((r) => !(r.post_id === id && r.user_id === state.me));
  sendLive("react", { post: id, face: now === face ? null : face });
  void later("react", { p_post: id, p_face: now === face ? null : face }, ["reacts"], { reacts: now === face ? rest : [{ post_id: id, user_id: state.me ?? "", face }, ...rest] });
}
/** Says who I am to the pair, and so to this whole phone: DuoSync takes it from there. */
export const setRole = (role: Role): Promise<void> => later("me_set", { p: { role } }, ["members"], { members: state.members.map((m) => (m.user_id === state.me ? { ...m, role } : m)) });

/** Dresses one of the two. Both phones see it. */
export const dress = (seat: 0 | 1, wear: Wear): Promise<void> => later("dress", { p_seat: seat, p_wear: wear }, ["members"], { members: state.members.map((m) => (m.seat === seat ? { ...m, wear } : m)) });

// ------------------------------------------------------------------ live
let channel: RealtimeChannel | null = null;
let channelFor: string | null = null;
let typingOff: ReturnType<typeof setTimeout> | undefined;
type Live = { from: string; [k: string]: unknown };
const liveListeners = new Map<string, Set<(p: Live) => void>>();

/** Short-lived messages straight between the phones: typing, a stroke, a tug. Nothing is stored. */
export function onLive(event: string, fn: (p: Live) => void): () => void {
  const list = liveListeners.get(event) ?? new Set();
  list.add(fn);
  liveListeners.set(event, list);
  return () => void list.delete(fn);
}
export function sendLive(event: string, payload: Record<string, unknown> = {}): void {
  if (channel?.state === "joined") void channel.send({ type: "broadcast", event: "live", payload: { ...payload, e: event, from: state.me } });
}
let place: string | null = null;
export function setPlace(p: string | null): void {
  if (place === "chat" && p !== "chat") olderThan = null;
  place = p;
  if (channel?.state === "joined" && document.visibilityState === "visible") void channel.track({ user: state.me, place, t: Date.now() });
}

/** They stopped, or what they were writing is here. */
function quiet(): void {
  clearTimeout(typingOff);
  if (state.here.typing) set({ here: { ...state.here, typing: false, doing: undefined } });
}
/** What their phone sent ahead of the server: see live.ts. */
function ahead(p: Live): void {
  const now = Date.now();
  if (p.e === "msg") {
    const got = readPost(p, p.from, now);
    if (!got || state.posts.some((x) => x.id === got.id)) return;
    set({ posts: [...state.posts, got] });
    quiet();
  } else if (p.e === "move") {
    const got = readMove(p, p.from, state.games, state.moves, now);
    if (got) set({ moves: [got, ...state.moves] });
  } else if (p.e === "react") set({ reacts: reactLive(p, p.from, state.reacts) });
}

/** Pick the newest presence entry without crashing on an empty array. */
export function newestPresence<T extends { t: number }>(items: readonly T[] | undefined): T | undefined {
  return items && items.length > 0 ? items.reduce((a, b) => (b.t > a.t ? b : a)) : undefined;
}

async function listen(): Promise<void> {
  const couple = state.couple?.id;
  if (!couple || (channel && channelFor === couple)) return;
  const sb = await duoClient();
  if (channel) await sb.removeChannel(channel);
  channelFor = couple;
  await sb.realtime.setAuth();
  channel = sb
    .channel(`duo:${couple}`, { config: { private: true, presence: { key: state.me ?? "" } } })
    .on("broadcast", { event: "change" }, ({ payload }) => refresh(TABLE_KEY[(payload as { t: string }).t] ?? ALL))
    .on("broadcast", { event: "live" }, ({ payload }) => {
      const p = payload as Live;
      if (p.from === state.me) return;
      if (p.e === "typing") {
        clearTimeout(typingOff);
        const doing = p.doing === "photo" || p.doing === "voice" ? p.doing : undefined;
        set({ here: { ...state.here, typing: true, doing } });
        typingOff = setTimeout(quiet, 3500);
      } else ahead(p);
      liveListeners.get(String(p.e))?.forEach((fn) => fn(p));
    })
    .on("presence", { event: "sync" }, () => {
      const all = channel?.presenceState<{ user: string; place: string | null; t: number }>() ?? {};
      const them = Object.entries(all).find(([k]) => k !== state.me)?.[1];
      // A page that was just left can linger for a moment, so the newest word counts.
      const newest = newestPresence(them);
      set({ here: { ...state.here, on: !!newest, place: newest?.place ?? null } });
    })
    .subscribe((status) => {
      if (status === "SUBSCRIBED") {
        if (document.visibilityState === "visible") void channel?.track({ user: state.me, place, t: Date.now() });
        // Whatever moved while the line was down. Right after a full read that is a second or two at most.
        refresh(Date.now() - readAll < 10_000 ? HOT : ALL);
      }
    });
}

// ------------------------------------------------------------------ start
let started = false;
export function startDuo(): void {
  if (started || typeof window === "undefined") return;
  started = true;
  void (async () => {
    const saved = await (early ?? readKept());
    early = null;
    if (saved && state.phase === "loading") {
      const kept = saved.value as Partial<State>;
      // Written without a signal and not sent yet: still in the chat after Life was closed.
      const out = (await disk().outbox.orderBy("at").toArray().catch(() => [])).filter((o) => !o.fn);
      const known = new Set((kept.posts ?? []).map((p) => p.id));
      const unsent = out.filter((o) => !known.has(o.id)).map((o): Post => {
        if (o.photo) putLocalPhoto(o.id, o.photo);
        const a = o.args as { p_kind: PostKind; p_body: string | null; p_meta: Post["meta"]; p_reply: string | null };
        return { id: o.id, author: kept.me ?? null, kind: a.p_kind, body: a.p_body, photo: o.photo ? `local:${o.id}` : null, meta: a.p_meta ?? {}, reply_to: a.p_reply, created_at: new Date(o.at).toISOString(), gone_at: null, waiting: true };
      });
      set({ ...kept, posts: [...(kept.posts ?? []), ...unsent], online: state.online });
    }
    const session = await duoClient().then((sb) => sb.auth.getSession()).then((r) => r.data.session).catch(() => null);
    if (session) set({ me: session.user.id });
    // Without a signal an old sign-in can't be renewed. That isn't being signed out: what's on the phone stays.
    else if (!signedInBefore()) return set({ ...EMPTY, me: null, phase: "none" });
    await wake();
  })();
  const back = () => {
    if (document.visibilityState !== "visible") return void hide();
    if (state.me) void wake();
  };
  document.addEventListener("visibilitychange", back);
  window.addEventListener("online", back);
  setInterval(() => document.visibilityState === "visible" && state.me && !state.online && void wake(), 15_000);
}

/** Life is behind something else, or the phone is locked: that isn't being here. */
function hide(): void {
  if (channel?.state === "joined") void channel.untrack();
}

async function wake(): Promise<void> {
  ALL.forEach((k) => wanted.add(k));
  await pull();
  if (state.online) await listen().catch(() => {});
  if (channel?.state === "joined" && document.visibilityState === "visible") void channel.track({ user: state.me, place, t: Date.now() });
  if (state.online && state.couple) void rpc("seen").catch(() => {});
  void flush();
}

// ------------------------------------------------------------------ pairing
export async function begin(input: { name: string; role: Role; lang: Lang; wedding: string | null }): Promise<void> {
  const me = await phoneAccount(null);
  set({ me });
  await rpc("start", { p_name: input.name, p_role: input.role, p_lang: input.lang, p_wedding: input.wedding });
  await wake();
}
export async function join(input: { code: string; name: string; role: Role; lang: Lang }): Promise<void> {
  const me = await phoneAccount(input.code);
  set({ me });
  await rpc("join", { p_code: input.code, p_name: input.name, p_role: input.role, p_lang: input.lang });
  await wake();
}
export const newCode = (who: "partner" | "me") => rpc<string>("code", { p_for: who });
export async function leave(): Promise<void> {
  await rpc("leave");
  const sb = await duoClient();
  if (channel) await sb.removeChannel(channel);
  channel = null;
  channelFor = null;
  await sb.auth.signOut();
  await Promise.all([disk().kv.clear(), disk().outbox.clear()]);
  if ("caches" in window) await caches.delete(PHOTOS);
  clearDuoRuntime();
  clearDrafts();
  set({ ...EMPTY, me: null, phase: "none" });
}

// ------------------------------------------------------------------ chat, kept until it's sent
export type NewPost = { id?: string; kind: PostKind; body?: string; photo?: Blob; meta?: Record<string, unknown>; reply?: string | null };
export const outboxInfo = async (): Promise<{ total: number; failed: number }> => {
  const rows = await disk().outbox.toArray().catch(() => []);
  return { total: rows.length, failed: rows.filter((r) => !!r.failed).length };
};

export async function postBatch(items: NewPost[]): Promise<string[]> {
  if (!items.length) return [];
  const base = Date.now();
  const outgoing: Outgoing[] = [];
  const optimistic: Post[] = [];
  for (let i = 0; i < items.length; i++) {
    const p = items[i], id = p.id ?? crypto.randomUUID(), at = base + i;
    const args = { p_id: id, p_kind: p.kind, p_body: p.body ?? null, p_meta: p.meta ?? {}, p_reply: p.reply ?? null };
    outgoing.push({ id, at, args, photo: p.photo });
    if (p.photo) putLocalPhoto(id, p.photo);
    optimistic.push({
      id, author: state.me, kind: p.kind, body: p.body ?? null, photo: p.photo ? `local:${id}` : null, meta: p.meta ?? {},
      reply_to: p.reply ?? null, created_at: new Date(at).toISOString(), gone_at: null, waiting: true,
    });
  }
  await disk().outbox.bulkPut(outgoing);
  set({ posts: [...state.posts.filter((x) => !optimistic.some((o) => o.id === x.id)), ...optimistic] });
  for (const op of optimistic) {
    const soon = postLive({ id: op.id, kind: op.kind, body: op.body, meta: op.meta, reply_to: op.reply_to });
    if (soon) sendLive("msg", soon);
  }
  void flush();
  return optimistic.map((o) => o.id);
}

export async function retryPost(id: string): Promise<void> {
  const row = await disk().outbox.get(id).catch(() => undefined);
  if (!row) return;
  await disk().outbox.put({ ...row, tries: 0, failed: undefined });
  set({ posts: state.posts.map((p) => (p.id === id ? { ...p, waiting: true, failed: false } : p)) });
  void flush();
}

export async function dropFailedPost(id: string): Promise<void> {
  await disk().outbox.delete(id).catch(() => {});
  const u = localPhotos.get(id);
  if (u) { URL.revokeObjectURL(u); localPhotos.delete(id); }
  set({ posts: state.posts.filter((p) => p.id !== id) });
}

export async function post(p: NewPost): Promise<string> {
  return (await postBatch([p]))[0];
}

/**
 * Does something on the server now, or as soon as there's a signal, in the order it was done.
 * `seen` is how it looks here in the meantime.
 */
export async function later(fn: string, args: Record<string, unknown>, then: Key[], seen: Partial<Tables> | ((s: State) => Partial<Tables>)): Promise<void> {
  await disk().outbox.put({ id: crypto.randomUUID(), at: Date.now(), args, fn, then });
  // Worked out only now: several asked for at once would otherwise each forget the others.
  set(typeof seen === "function" ? seen(state) : seen);
  void save();
  void flush();
}

const MAX_TRIES = 5;
const isPermanentError = (e: unknown): boolean => {
  const code = (e as { code?: string } | null)?.code ?? "";
  return /^2[23]/.test(code) || code === "refused";
};
let flushing = false;
export async function flush(): Promise<void> {
  if (flushing || !state.couple) return;
  flushing = true;
  const done: Key[] = [];
  let sent = false;
  try {
    // Round again for what was added meanwhile, until it's empty or the signal goes.
    for (let clear = true; clear; ) {
      const rows = (await disk().outbox.orderBy("at").toArray()).filter((r) => !r.failed);
      if (!rows.length) break;
      for (const out of rows) {
        let beat: ReturnType<typeof setInterval> | undefined;
        try {
          const tell = () => sendLive("typing", { doing: ENDS[out.photo!.type.split(";")[0]] ? "voice" : "photo" });
          if (out.photo) tell();
          beat = out.photo ? setInterval(tell, 2500) : undefined;
          const photo = out.photo ? await upload(out.photo, out.id) : null;
          if (beat !== undefined) { clearInterval(beat); beat = undefined; }
          await rpc(out.fn ?? "send", out.fn ? out.args : { ...out.args, p_photo: photo });
        } catch (e) {
          if (beat !== undefined) { clearInterval(beat); beat = undefined; }
          const offline = e instanceof DuoError && e.code === "offline";
          if (offline) {
            set({ online: false });
            clear = false;
            break;
          }
          const tries = (out.tries ?? 0) + 1;
          const permanent = isPermanentError(e);
          if (permanent || tries >= MAX_TRIES) {
            const msg = e instanceof Error ? e.message : "send failed";
            await disk().outbox.put({ ...out, tries, failed: msg }).catch(() => {});
            set({ posts: state.posts.map((p) => (p.id === out.id ? { ...p, waiting: false, failed: true } : p)) });
            continue;
          }
          // Transient error (5xx / 401 refresh / 429): keep in outbox for retry instead of silently dropping!
          await disk().outbox.put({ ...out, tries }).catch(() => {});
          clear = false;
          break;
        }
        await disk().outbox.delete(out.id);
        sent = true;
        done.push(...(out.then ?? []));
        set({ posts: state.posts.map((p) => (p.id === out.id ? { ...p, waiting: false, failed: false } : p)) });
      }
    }
    if (sent) refresh([...new Set<Key>(["posts", ...done])]);
  } finally {
    flushing = false;
  }
}

// ------------------------------------------------------------------ photos
export const PHOTOS = "duo-photos";
/** Where the small copy of a photo lies (thumbs.ts), in the same box so it goes when the photo goes. */
export const smallKey = (path: string) => `/duo/small/${path}`;
const localPhotos = new Map<string, string>();
const urls = new Map<string, Promise<string | null>>();
const MAX_BLOB_URLS = 60;
function putLocalPhoto(id: string, blob: Blob): void {
  const prev = localPhotos.get(id);
  if (prev?.startsWith("blob:")) URL.revokeObjectURL(prev);
  localPhotos.set(id, URL.createObjectURL(blob));
}
const photoCleanups = new Set<(path?: string) => void>();
/** Register a cleanup hook invoked with a photo path on unsend, or no path on leave. */
export function onPhotoCleanup(fn: (path?: string) => void): () => void {
  photoCleanups.add(fn);
  return () => void photoCleanups.delete(fn);
}
function clearDuoRuntime(): void {
  clearTimeout(timer);
  timer = undefined;
  clearTimeout(typingOff);
  typingOff = undefined;
  wanted.clear();
  olderThan = null;
  toldRead = 0;
  readAll = 0;
  place = null;
  for (const u of localPhotos.values()) {
    if (u.startsWith("blob:")) URL.revokeObjectURL(u);
  }
  localPhotos.clear();
  for (const job of urls.values()) {
    void job.then((u) => { if (u?.startsWith("blob:")) URL.revokeObjectURL(u); }).catch(() => {});
  }
  urls.clear();
  photoCleanups.forEach((fn) => fn());
}
function putBlobUrl(path: string, job: Promise<string | null>): void {
  if (urls.has(path)) urls.delete(path);
  urls.set(path, job);
  while (urls.size > MAX_BLOB_URLS) {
    const oldest = urls.keys().next().value;
    if (!oldest) break;
    const evicted = urls.get(oldest);
    urls.delete(oldest);
    void evicted?.then((u) => { if (u?.startsWith("blob:")) URL.revokeObjectURL(u); }).catch(() => {});
  }
}
/** Voice messages travel the same way as photos, in the same private box. */
const ENDS: Record<string, string> = { "audio/webm": "webm", "audio/mp4": "m4a", "audio/ogg": "ogg" };

/** Unsent on either phone: the copy kept here goes too. */
async function forget(was: Post[], now: Post[]): Promise<void> {
  const gone = new Set(now.filter((p) => p.gone_at).map((p) => p.id));
  const paths = was.flatMap((p) => (p.photo && !p.photo.startsWith("local:") && gone.has(p.id) ? [p.photo] : []));
  if (!paths.length || !("caches" in window)) return;
  const box = await caches.open(PHOTOS).catch(() => null);
  for (const path of paths) {
    const prev = urls.get(path);
    urls.delete(path);
    void prev?.then((u) => { if (u?.startsWith("blob:")) URL.revokeObjectURL(u); }).catch(() => {});
    photoCleanups.forEach((fn) => fn(path));
    await box?.delete(`/duo/${path}`).catch(() => {});
    await box?.delete(smallKey(path)).catch(() => {});
  }
}

export async function upload(blob: Blob, id: string = crypto.randomUUID()): Promise<string> {
  const type = blob.type.split(";")[0] || "image/jpeg";
  const path = `${state.couple?.id}/${state.me}/${id}.${ENDS[type] ?? "jpg"}`;
  const sb = await duoClient();
  // The phone keeps its own copy, so the browser needs none.
  const { error } = await sb.storage.from("duo-photos").upload(path, blob, { contentType: ENDS[type] ? type : "image/jpeg", cacheControl: "0" });
  // The same photo again after a lost answer is fine; it's the same file.
  if (error && !/exists/i.test(error.message)) throw new DuoError("offline");
  if ("caches" in window) await (await caches.open(PHOTOS)).put(`/duo/${path}`, new Response(blob)).catch(() => {});
  return path;
}

/** The picture itself, small enough to hand to the widget. */
export async function photoData(path: string): Promise<string | null> {
  const url = await photoUrl(path);
  if (!url) return null;
  let blob: Blob;
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    blob = await res.blob();
  } catch {
    return null;
  }
  return new Promise((done) => {
    const r = new FileReader();
    r.onload = () => done(String(r.result).split(",")[1] ?? null);
    r.onerror = () => done(null);
    r.readAsDataURL(blob);
  });
}

/** An address this page can show. The file is fetched once and then lives on the phone. */
export function photoUrl(path: string): Promise<string | null> {
  if (path.startsWith("local:")) return Promise.resolve(localPhotos.get(path.slice(6)) ?? null);
  const known = urls.get(path);
  if (known) {
    // Refresh LRU order.
    urls.delete(path);
    urls.set(path, known);
    return known;
  }
  const job = (async () => {
    const box = "caches" in window ? await caches.open(PHOTOS).catch(() => null) : null;
    const hit = await box?.match(`/duo/${path}`).catch(() => undefined);
    if (hit) return URL.createObjectURL(await hit.blob());
    const sb = await duoClient();
    // Asked for under an address of its own: the server's delivery cache answers a known address by itself
    // for up to an hour, also after an unsend.
    const { data, error } = await sb.storage.from("duo-photos").download(path, { cacheNonce: crypto.randomUUID() });
    if (error || !data) {
      urls.delete(path); // try again next time it's on screen
      return null;
    }
    await box?.put(`/duo/${path}`, new Response(data)).catch(() => {});
    return URL.createObjectURL(data);
  })();
  putBlobUrl(path, job);
  return job;
}

// ------------------------------------------------------------------ small helpers for the screens
export const meOf = (s: State): Member | undefined => s.members.find((m) => m.user_id === s.me);
export const themOf = (s: State): Member | undefined => s.members.find((m) => m.user_id !== s.me);
