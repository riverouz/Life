import { sideOf, userOf, type MoveRow, type Setup, type Side } from "./types";

/** Draw and guess: they take turns drawing, three pictures each. Found words score for both, because you win it together. */
export const DRAW_ROUNDS = 6;
/** How thick a line is, for the three pens. */
export const PENS = [9, 22, 48] as const;
export type Hint = "hot" | "cold";
export type Stroke = { c: number; w: number; p: number[] };
/** The pens, by the number a stroke carries. */
export const COLORS = ["#1b2445", "#ff5d4d", "#ffc531", "#3fae62", "#3f7bf6", "#c98b4b"];
/** Of the word being guessed: how long its parts are and its first letters, in English and in Arabic. */
export type Blank = { long: number[]; start: string };
/** A guesser who is stuck gets a letter: the first after two wrong guesses, the second after four. */
export const lettersFor = (b: Blank, wrong: number): string => {
  const n = Number.isFinite(wrong) && wrong > 0 ? Math.floor(wrong / 2) : 0;
  return [...b.start].slice(0, Math.min(n, Math.max(1, (b.long[0] ?? 0) - 2))).join("");
};
export type Draw = {
  round: number;
  drawer: Side;
  /** Strokes of this round, points as x,y pairs from 0 to 1000. */
  strokes: Stroke[];
  sent: boolean;
  /** Said along with the drawing. Not there when an older Life drew it. */
  blanks: readonly [en: Blank, ar: Blank] | null;
  guesses: { text: string; ok: boolean; up: boolean; /** What the one who drew said to it: close, or nowhere near. */ hint?: Hint }[];
  results: { ok: boolean; tries: number; /** The drawing of that round. */ strokes: Stroke[] }[];
  over: boolean;
};

export const drawerOf = (round: number): Side => (round % 2) as Side;

const isStroke = (s: unknown): s is Stroke => {
  const x = s as Stroke;
  return !!x && Number.isInteger(x.c) && x.c >= 0 && typeof x.w === "number" && Number.isFinite(x.w) && x.w > 0 && Array.isArray(x.p) && x.p.length % 2 === 0 && x.p.every((n) => typeof n === "number" && Number.isFinite(n) && n >= 0 && n <= 1000);
};

const spelled = (s: string) => [...s.replace(/[\u064b-\u0652\u0640]/g, "")];
/** What goes out with a drawing about its word ("english|arabic"): enough to help, too little to tell. */
export const blanksOf = (body: string): [number[], string][] => body.split("|").slice(0, 2).map((x) => { const parts = x.trim().split(/\s+/).map(spelled); return [parts.map((p) => p.length), parts[0].slice(0, 2).join("")]; });
const isBlank = (x: unknown): x is [number[], string] => Array.isArray(x) && Array.isArray(x[0]) && x[0].length > 0 && x[0].length < 5 && x[0].every((n) => Number.isInteger(n) && n > 0 && n < 20) && typeof x[1] === "string" && x[1].length < 5;
const blanksIn = (x: unknown): Draw["blanks"] => {
  const [en, ar] = Array.isArray(x) ? (x as unknown[]) : [];
  return isBlank(en) && isBlank(ar) ? [{ long: en[0], start: en[1] }, { long: ar[0], start: ar[1] }] : null;
};

export function playDraw(setup: Setup, moves: MoveRow[]): Draw {
  const s: Draw = { round: 0, drawer: 0, strokes: [], sent: false, blanks: null, guesses: [], results: [], over: false };
  for (const m of moves) {
    if (s.over) break;
    const mv = m.move as { sys?: string; round?: number; strokes?: unknown; text?: string; ok?: boolean; up?: boolean; hint?: unknown; of?: unknown; b?: unknown };
    if (mv.round !== s.round) continue;
    const side = sideOf(setup, m.user_id);
    if (!mv.sys && side === s.drawer && !s.sent && Array.isArray(mv.strokes)) {
      s.strokes = mv.strokes.filter(isStroke);
      s.sent = true;
      s.blanks = blanksIn(mv.b);
    } else if (!mv.sys && side === s.drawer && s.sent && (mv.hint === "hot" || mv.hint === "cold") && typeof mv.of === "number" && Number.isInteger(mv.of) && mv.of >= 0 && mv.of < s.guesses.length) {
      s.guesses[mv.of] = { ...s.guesses[mv.of], hint: mv.hint };
    } else if (mv.sys === "guess" && side !== null && side !== s.drawer && s.sent) {
      s.guesses.push({ text: String(mv.text ?? ""), ok: !!mv.ok, up: !!mv.up });
      if (mv.ok || mv.up) {
        s.results.push({ ok: !!mv.ok, tries: s.guesses.length, strokes: s.strokes });
        s.round++;
        s.drawer = drawerOf(s.round);
        s.strokes = [];
        s.sent = false;
        s.blanks = null;
        s.guesses = [];
        s.over = s.round >= DRAW_ROUNDS;
      }
    }
  }
  return s;
}

/** A word as the server compares it: no marks, one spelling for the look-alikes, and no article. */
export const bare = (s: string): string => s.toLowerCase().trim().split(/\s+/).map((p) => p.replace(/[\u064b-\u0652\u0640]/g, "").replace(/[أإآى]/g, "ا").replace(/ة/g, "ه").replace(/ؤ/g, "و").replace(/ئ/g, "ي").replace(/[^\p{L}\p{N}]/gu, "").replace(/^ال(?=..)/, "")).filter((p, _, all) => all.length < 2 || !/^(the|an?)$/.test(p)).join("");

/** Same word: both write a word blind, then try to land on the same one. */
export type Meld = { round: number; done: boolean };
export function playMeld(_setup: Setup, moves: MoveRow[]): Meld {
  const s: Meld = { round: 0, done: false };
  for (const m of moves) {
    if (s.done) break;
    const mv = m.move as { sys?: string; round?: number; same?: boolean };
    if (mv.sys !== "open" || mv.round !== s.round) continue;
    if (mv.same) s.done = true;
    else s.round++;
  }
  return s;
}

/** Whether that user draws now. */
export const isDrawer = (setup: Setup, s: Draw, me: string): boolean => userOf(setup, s.drawer) === me;
