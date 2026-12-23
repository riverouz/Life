export type Role = "groom" | "bride";
export type Lang = "en" | "ar";
export const SHARE_KEYS = ["food", "water", "drinks", "mood", "sleep", "weight", "habits", "steps", "workout", "waist", "stand", "energy"] as const;
export type ShareKey = (typeof SHARE_KEYS)[number];
export type DayData = Partial<Record<ShareKey, number | boolean>>;

export type Couple = { id: string; wedding_on: string | null };
export type Member = { user_id: string; seat: 0 | 1; name: string; role: Role; lang: Lang; share: Partial<Record<ShareKey | "asked", true>>; seen_at: string };
export type PostKind = "text" | "photo" | "sticker" | "todo" | "workout" | "reveal" | "duel" | "goal" | "game" | "voice";
export type Post = {
  id: string;
  author: string | null;
  kind: PostKind;
  body: string | null;
  photo: string | null;
  meta: Record<string, unknown>;
  reply_to: string | null;
  created_at: string;
  gone_at: string | null;
  /** Only on this phone: not on the server yet. */
  waiting?: boolean;
};
export type React_ = { post_id: string; user_id: string; face: string };
export type MealSlot = "breakfast" | "lunch" | "dinner" | "snack";
export type Reveal = { id: string; kind: "meal" | "question"; day: string; slot: string; done: string[]; opened_at: string | null; created_at: string };
export type Part = { reveal_id: string; user_id: string; photo: string | null; body: string | null; at: string };
export type Metric = "steps" | "sleep" | "water";
export type Duel = { id: string; starts: string; metric: Metric; stake: string; asked_by: string | null; accepted_at: string | null; closed_at: string | null; winner: string | null };
export type DuelDay = { duel_id: string; user_id: string; day: string; value: number };
export type Goal = { id: string; title: string; unit: string | null; target: number; created_by: string | null; created_at: string; done_at: string | null; gone_at: string | null };
export type GoalAdd = { id: string; goal_id: string; user_id: string; amount: number; at: string };
/** A day on which both logged something, and what kind of day it was, from what both can already see. */
export type Bloom = { day: string; kind?: string };
/** What one of them put under a day in the album. */
export type Mark = { day: string; seat: 0 | 1; line: string | null; heart: boolean };
export type DayRow = { user_id: string; day: string; data: DayData; updated_at: string };
export type GameKind = "four" | "dots" | "pairs" | "draw" | "meld" | "tug";
export type Game = { id: string; kind: GameKind; seed: number; first: string; moves: number; over_at: string | null; winner: string | null; created_at: string; moved_at: string };
export type Move = { game_id: string; n: number; user_id: string | null; move: Record<string, unknown>; at: string };
export type Seal = { game_id: string; round: number; user_id: string; body: string; opened_at: string | null };

/** What the two changed about a job on the wedding list, or a job of their own (see lib/jobs.ts). */
export type JobRow = { id: string; title: string | null; who: "0" | "1" | "both" | null; day: string | null; done_at: string | null; done_by: 0 | 1 | null; gone_at: string | null };

export type Tables = {
  couple: Couple | null;
  members: Member[];
  posts: Post[];
  reacts: React_[];
  reveals: Reveal[];
  parts: Part[];
  duels: Duel[];
  duelDays: DuelDay[];
  goals: Goal[];
  adds: GoalAdd[];
  days: DayRow[];
  blooms: Bloom[];
  marks: Mark[];
  /** Seats that said yes to chat photos in the album, and the photos taken out of it. */
  chatYes: number[];
  albumOut: string[];
  games: Game[];
  moves: Move[];
  seals: Seal[];
  jobs: JobRow[];
};
export const EMPTY: Tables = { couple: null, members: [], posts: [], reacts: [], reveals: [], parts: [], duels: [], duelDays: [], goals: [], adds: [], days: [], blooms: [], marks: [], chatYes: [], albumOut: [], games: [], moves: [], seals: [], jobs: [] };
