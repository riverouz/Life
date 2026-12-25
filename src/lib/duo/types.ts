import type { Line } from "./lines";
export type Role = "groom" | "bride";
export type Lang = "en" | "ar";
export const SHARE_KEYS = ["food", "water", "drinks", "mood", "sleep", "weight", "habits", "steps", "workout", "waist", "stand", "energy"] as const;
export type ShareKey = (typeof SHARE_KEYS)[number];
export type DayData = Partial<Record<ShareKey, number | boolean>>;

/** What a character has on: a name from wear.ts for each place. */
export type Wear = Partial<Record<"hat" | "face" | "neck" | "body", string>>;
export type Couple = { id: string; wedding_on: string | null; /** The honeymoon: where, and from when till when. */ trip_to?: string | null; trip_from?: string | null; trip_till?: string | null };
export type Member = { user_id: string; seat: 0 | 1; name: string; role: Role; lang: Lang; share: Partial<Record<ShareKey | "asked", true>>; seen_at: string; /** How far they have read in the chat. Not there on an older server. */ read_at?: string | null; wear?: Wear };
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
  /** Came straight from their phone at this time, ahead of the server. */
  live?: number;
};
export type React_ = { post_id: string; user_id: string; face: string };
export type MealSlot = "breakfast" | "lunch" | "dinner" | "snack";
export type Reveal = { id: string; kind: "meal" | "question"; day: string; slot: string; done: string[]; opened_at: string | null; created_at: string;
  /** Alone under its lid for too long: the two characters ate it. It is open as it is, and nothing more goes in. */
  eaten_at?: string | null };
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
export type GameKind = "four" | "dots" | "pairs" | "draw" | "meld" | "tug" | "know" | "lines";
export type Game = { id: string; kind: GameKind; seed: number; first: string; moves: number; over_at: string | null; winner: string | null; created_at: string; moved_at: string; waits_n?: number | null };
export type Move = { game_id: string; n: number; user_id: string | null; move: Record<string, unknown>; at: string; /** Came straight from their phone, ahead of the server. */ live?: number };
export type Seal = { game_id: string; round: number; user_id: string; body: string; opened_at: string | null };

/** What the two changed about a job on the wedding list, or a job of their own (see lib/jobs.ts). */
export type JobRow = { id: string; title: string | null; who: "0" | "1" | "both" | null; day: string | null; done_at: string | null; done_by: 0 | 1 | null; gone_at: string | null };

/** One evening of one of them: in bed, up again, and whether a note waits for the other. Never its words. */
export type Night = { night: string; seat: 0 | 1; bed_at: string; up_at: string | null; note_at: string | null; post_id: string | null };
/** A cake each for one job of the wedding list (see cake.ts). Theirs shows once both are baked. */
export type Cake = { id: string; job_id: string; seed: number; mine: number[] | null; theirs: number[] | null; theirs_in: boolean; in_at: string | null; done_at: string | null; loser: 0 | 1 | null };
/** "Who knows who": six answers and six guesses each, "012301|110023" (see know.ts). */
export type Quiz = { id: string; n: number; by: 0 | 1; created_at: string; mine: string | null; theirs: string | null; theirs_in: boolean; in_at: string | null; done_at: string | null; winner: 0 | 1 | null };

/** "Say it for me": a line and a face for the other one in each of four scenes (see lines.ts). Theirs shows once both are in. */
export type Strip = { id: string; n: number; by: 0 | 1; created_at: string; mine: Line[] | null; theirs: Line[] | null; theirs_in: boolean; put_at: string | null; done_at: string | null; /** Which of the four lines sound like me, "0110": mine on theirs, theirs on mine. */ my_marks: string | null; their_marks: string | null;
  /** A story about the two: which one, and what it mentions as it was when it began (see oursOf). */ about?: { s: string; v: Record<string, unknown> } | null };
/** A photo the two picked for Pairs. `chat`: it is the one of the message with this id. */
export type Card = { id: string; seat: 0 | 1; photo: string; chat: boolean; at: string };

/** A question with two to four answers. `theirs` stays null until both have picked. */
export type Vote = { id: string; seat: 0 | 1; title: string; options: { t?: string; p?: string }[]; mine: number | null; theirs: number | null; theirs_in: boolean; created_at: string; done_at: string | null };
/** A message written now that arrives later. Only ever my own. `at` null: on the wedding morning. */
export type LaterNote = { id: string; body: string; at: string | null; created_at: string };
/** One line of a list the two share: for the home, the suitcase, a booking of the trip, or a step of the wedding day. */
export type ThingList = "home" | "pack" | "trip" | "day";
export type Thing = { id: string; list: ThingList; title: string; note: string | null; kind: string | null; who: "0" | "1" | "both" | null; day: string | null; done_at: string | null; done_by: 0 | 1 | null; at: string; /** "HH:MM", for a step of the day. */ clock?: string | null };

/** A habit the two keep together (see habits.ts). It lives on each phone as an ordinary habit under the same id. */
export type SharedHabit = { id: string; name: string; emoji: string; plan: { frequency: "daily" | "interval" | "days"; everyN: number; days: string }; start: string; asked_by: 0 | 1; yes_at: string | null; gone_at: string | null; at: string };
/** One seat's tick on one day of a shared habit. */
export type HabitDay = { habit_id: string; day: string; seat: 0 | 1 };

export type Tables = {
  couple: Couple | null;
  members: Member[];
  votes: Vote[];
  letters: LaterNote[];
  things: Thing[];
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
  nights: Night[];
  cakes: Cake[];
  quizzes: Quiz[];
  strips: Strip[];
  cards: Card[];
  shared: SharedHabit[];
  halves: HabitDay[];
};
export const EMPTY: Tables = { votes: [], letters: [], things: [], couple: null, members: [], posts: [], reacts: [], reveals: [], parts: [], duels: [], duelDays: [], goals: [], adds: [], days: [], blooms: [], marks: [], chatYes: [], albumOut: [], games: [], moves: [], seals: [], jobs: [], nights: [], cakes: [], quizzes: [], strips: [], cards: [], shared: [], halves: [] };
