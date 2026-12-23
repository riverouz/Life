import { shuffled, sideOf, userOf, type MoveRow, type Setup, type Side } from "./types";

/** Draw and guess: they take turns drawing, three pictures each. Found words score for both, because you win it together. */
export const DRAW_ROUNDS = 6;
export type Stroke = { c: number; w: number; p: number[] };
export type Draw = {
  round: number;
  drawer: Side;
  /** Strokes of this round, points as x,y pairs from 0 to 1000. */
  strokes: Stroke[];
  sent: boolean;
  guesses: { text: string; ok: boolean; up: boolean }[];
  results: { ok: boolean; tries: number }[];
  over: boolean;
};

export const drawerOf = (round: number): Side => (round % 2) as Side;

const isStroke = (s: unknown): s is Stroke => {
  const x = s as Stroke;
  return !!x && Number.isInteger(x.c) && typeof x.w === "number" && Array.isArray(x.p) && x.p.length % 2 === 0 && x.p.every((n) => typeof n === "number" && n >= 0 && n <= 1000);
};

export function playDraw(setup: Setup, moves: MoveRow[]): Draw {
  const s: Draw = { round: 0, drawer: 0, strokes: [], sent: false, guesses: [], results: [], over: false };
  for (const m of moves) {
    if (s.over) break;
    const mv = m.move as { sys?: string; round?: number; strokes?: unknown; text?: string; ok?: boolean; up?: boolean };
    if (mv.round !== s.round) continue;
    const side = sideOf(setup, m.user_id);
    if (!mv.sys && side === s.drawer && !s.sent && Array.isArray(mv.strokes)) {
      s.strokes = mv.strokes.filter(isStroke);
      s.sent = true;
    } else if (mv.sys === "guess" && side !== s.drawer && s.sent) {
      s.guesses.push({ text: String(mv.text ?? ""), ok: !!mv.ok, up: !!mv.up });
      if (mv.ok || mv.up) {
        s.results.push({ ok: !!mv.ok, tries: s.guesses.length });
        s.round++;
        s.drawer = drawerOf(s.round);
        s.strokes = [];
        s.sent = false;
        s.guesses = [];
        s.over = s.round >= DRAW_ROUNDS;
      }
    }
  }
  return s;
}

/** Same word: both write a word blind, then try to land on the same one. */
export type Meld = { round: number; done: boolean };
export function playMeld(_setup: Setup, moves: MoveRow[]): Meld {
  const s: Meld = { round: 0, done: false };
  for (const m of moves) {
    const mv = m.move as { sys?: string; round?: number; same?: boolean };
    if (mv.sys !== "open" || mv.round !== s.round) continue;
    if (mv.same) s.done = true;
    else s.round++;
  }
  return s;
}

/** Things to draw, English and Arabic side by side. */
export const DRAW_WORDS: readonly [string, string][] = [
  ["palm tree", "نخلة"], ["wedding cake", "كعكة"], ["ring", "خاتم"], ["cat", "قطة"], ["fish", "سمكة"], ["moon", "قمر"], ["umbrella", "مظلة"],
  ["teapot", "إبريق"], ["bicycle", "دراجة"], ["camel", "جمل"], ["airplane", "طائرة"], ["guitar", "غيتار"], ["kite", "طائرة ورقية"], ["key", "مفتاح"],
  ["glasses", "نظارة"], ["ice cream", "مثلجات"], ["bridge", "جسر"], ["boat", "قارب"], ["rose", "وردة"], ["pillow", "وسادة"], ["snail", "حلزون"],
  ["elephant", "فيل"], ["pizza", "بيتزا"], ["watermelon", "بطيخ"], ["ladder", "سلّم"], ["shoe", "حذاء"], ["candle", "شمعة"], ["butterfly", "فراشة"],
  ["rain", "مطر"], ["snowman", "رجل ثلج"], ["hat", "قبعة"], ["spider", "عنكبوت"], ["crown", "تاج"], ["tent", "خيمة"], ["octopus", "أخطبوط"],
  ["clock", "ساعة"], ["mirror", "مرآة"], ["honey", "عسل"], ["mountain", "جبل"], ["frog", "ضفدع"], ["pomegranate", "رمان"], ["door", "باب"],
  ["volcano", "بركان"], ["rocket", "صاروخ"], ["scissors", "مقص"], ["donkey", "حمار"], ["sofa", "أريكة"], ["bee", "نحلة"], ["envelope", "ظرف"],
  ["lighthouse", "منارة"], ["sheep", "خروف"], ["balloon", "بالون"], ["train", "قطار"], ["robot", "روبوت"], ["island", "جزيرة"], ["egg", "بيضة"],
  ["turtle", "سلحفاة"], ["swing", "أرجوحة"], ["sword", "سيف"], ["carpet", "سجادة"],
];

/** Three words to pick from. Each round has its own three, the same on both phones only in number, never shown to the guesser. */
export function wordChoices(setup: Setup, round: number, lang: "en" | "ar"): string[] {
  const deck = shuffled(DRAW_WORDS, setup.seed);
  return [0, 1, 2].map((i) => deck[(round * 3 + i) % deck.length][lang === "ar" ? 1 : 0]);
}

/** Whether that user draws now. */
export const isDrawer = (setup: Setup, s: Draw, me: string): boolean => userOf(setup, s.drawer) === me;
