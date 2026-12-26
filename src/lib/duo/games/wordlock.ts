import { seeded, sideOf, type MoveRow, type Setup, type Side } from "./types";

export const WORDLOCK_TRIES = 6;
export const EN_WORDS = [
  "HEART", "SMILE", "PEACE", "SWEET", "LIGHT", "CLOUD", "HONEY", "DREAM",
  "MUSIC", "STARS", "LAUGH", "COAST", "GREEN", "WATER", "BLOOM", "BREAD",
  "MAGIC", "SUNNY", "CHILL", "DANCE", "FLAME", "HAPPY", "LEMON", "QUIET",
] as const;

export const AR_WORDS = [
  "قمرنا", "وردة", "سماء", "ضحكة", "محبة", "رحلة", "نجمة", "سلام",
  "قلبك", "شايي", "دفاك", "ليلة", "حلوة", "خيرك", "أمل", "فرح",
].filter((w) => w.length === 4);

export type LetterMark = "hit" | "near" | "miss";

export function scoreGuess(target: string, guess: string): LetterMark[] {
  const t = [...target];
  const g = [...guess];
  const marks: LetterMark[] = Array(g.length).fill("miss");
  const pool: (string | null)[] = [...t];
  for (let i = 0; i < g.length; i++) {
    if (g[i] === pool[i]) { marks[i] = "hit"; pool[i] = null; }
  }
  for (let i = 0; i < g.length; i++) {
    if (marks[i] === "hit") continue;
    const idx = pool.indexOf(g[i]);
    if (idx >= 0) { marks[i] = "near"; pool[idx] = null; }
  }
  return marks;
}

export type WordLockState = {
  lang: "en" | "ar";
  target: string;
  len: number;
  guesses: [string[], string[]];
  solvedAt: [number | null, number | null];
  turn: Side | null;
  over: boolean;
  winner: Side | null;
};

export function playWordLock(setup: Setup, moves: MoveRow[]): WordLockState {
  const firstLang = moves[0]?.move.lang === "ar" ? "ar" : "en";
  const list = firstLang === "ar" ? AR_WORDS : EN_WORDS;
  const target = list[Math.floor(seeded(setup.seed + 91)() * list.length)] ?? list[0];
  const len = [...target].length;
  const guesses: [string[], string[]] = [[], []];
  const solvedAt: [number | null, number | null] = [null, null];

  for (const m of moves) {
    const side = sideOf(setup, m.user_id);
    if (side === null || typeof m.move.word !== "string") continue;
    const w = firstLang === "en" ? m.move.word.trim().toUpperCase() : m.move.word.trim();
    if ([...w].length !== len || solvedAt[side] !== null || guesses[side].length >= WORDLOCK_TRIES) continue;
    guesses[side].push(w);
    if (w === target) solvedAt[side] = guesses[side].length;
  }

  const done0 = solvedAt[0] !== null || guesses[0].length >= WORDLOCK_TRIES;
  const done1 = solvedAt[1] !== null || guesses[1].length >= WORDLOCK_TRIES;
  const over = done0 && done1;
  let winner: Side | null = null;
  if (over) {
    const a = solvedAt[0] ?? 99;
    const b = solvedAt[1] ?? 99;
    if (a < b) winner = 0;
    else if (b < a) winner = 1;
  }
  return { lang: firstLang, target, len, guesses, solvedAt, turn: over ? null : !done0 ? 0 : 1, over, winner };
}
