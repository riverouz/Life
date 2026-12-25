import { addDays, localDay, weekday, type Day } from "../dates";
import { shuffled } from "./games/types";
import type { Game } from "./types";

/** The week's race over all games with a winner. A week begins on Saturday. Nothing is kept: both phones count the same games. */
export const weekOf = (day: Day): Day => addDays(day, -((weekday(day) + 1) % 7));
export type Race = { mine: number; theirs: number };
export function raceOf(games: readonly Game[], week: Day, me: string | null, not?: string): Race {
  const r = { mine: 0, theirs: 0 }, till = addDays(week, 7);
  for (const g of games) {
    if (!g.winner || !g.over_at || g.id === not) continue;
    const day = localDay(g.over_at);
    if (day >= week && day < till) r[g.winner === me ? "mine" : "theirs"]++;
  }
  return r;
}

/** What whoever wins the week gets from the other one. Nothing that costs anything. */
export const PRIZES: readonly (readonly [en: string, ar: string])[] = [
  ["picking Friday's film", "اختيار فيلم الجمعة"], ["a tea, made without asking", "كوب شاي يصل دون طلب"], ["the last piece of dessert", "آخر قطعة من الحلوى"], ["a whole day of being right", "يوم كامل من «معك حق»"],
  ["the music in the car", "اختيار الموسيقى في السيارة"], ["three honest compliments", "ثلاث مجاملات صادقة"], ["a very silly voice note", "رسالة صوتية مضحكة"], ["choosing the next dinner", "اختيار العشاء القادم"],
  ["the last word, once", "الكلمة الأخيرة في نقاش واحد"], ["a song, sung out loud", "أغنية تُغنّى بصوت عالٍ"], ["a photo with a silly face", "صورة بتعبير مضحك"], ["a week off washing up", "إعفاء من غسل الصحون أسبوعًا"],
];
export function prizeOf(couple: string, week: Day): readonly [string, string] {
  let seed = 53;
  for (const ch of couple) seed = (Math.imul(seed, 31) + ch.charCodeAt(0)) | 0;
  const n = Math.floor(Date.parse(week) / 604_800_000);
  return shuffled(PRIZES, seed + Math.floor(n / PRIZES.length))[n % PRIZES.length];
}
