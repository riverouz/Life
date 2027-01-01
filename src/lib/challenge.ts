// Saqr's weekly challenge: one small stretch goal a week, on top of the daily list.
// The pick is fixed by the week, so the phone and the laptop agree without syncing it.

import { addDays, daysBetween, type Day } from "./dates";
import { weekStartOf } from "./insights";

export interface Challenge {
  id: string;
  emoji: string;
  /** How many days of the week count as a win. */
  goal: number;
  en: { title: string; how: string };
  ar: { title: string; how: string };
  /** Taken out of the rotation. Kept in the list so past weeks still read as they were. */
  retired?: boolean;
}

export const CHALLENGES: Challenge[] = [
  { id: "nosoda", emoji: "🥤", goal: 6, en: { title: "No fizzy drinks", how: "Water, tea or laban instead." }, ar: { title: "دون مشروبات غازية", how: "الماء أو الشاي أو اللبن بدلًا منها." } },
  { id: "walk", emoji: "🚶", goal: 5, en: { title: "A 20-minute walk", how: "After lunch or dinner counts double for your sugar." }, ar: { title: "مشي 20 دقيقة", how: "بعد الغداء أو العشاء أفضل لسكر الدم." } },
  { id: "bread", emoji: "🍞", goal: 5, en: { title: "One bread a meal", how: "One samoon or one khubz, not two." }, ar: { title: "رغيف واحد في الوجبة", how: "صمونة واحدة أو رغيف واحد، لا اثنان." } },
  { id: "phone", emoji: "📵", goal: 5, en: { title: "No phone in bed", how: "Charge it across the room tonight." }, ar: { title: "دون هاتف في السرير", how: "اشحنه بعيدًا عن السرير الليلة." } },
  { id: "veg", emoji: "🥗", goal: 5, en: { title: "Salad before dinner", how: "Half the plate green, then the rest." }, ar: { title: "سلطة قبل العشاء", how: "نصف الطبق خضار، ثم الباقي." } },
  { id: "water1", emoji: "💧", goal: 6, en: { title: "A glass when you wake", how: "Before tea, before the phone." }, ar: { title: "كوب ماء عند الاستيقاظ", how: "قبل الشاي وقبل الهاتف." } },
  { id: "sweets", emoji: "🍬", goal: 5, en: { title: "No sweets after 6", how: "Dates or fruit if you really want something." }, ar: { title: "دون حلويات بعد السادسة", how: "تمر أو فاكهة إن رغبت حقًا في شيء." } },
  { id: "stairs", emoji: "🪜", goal: 5, en: { title: "Stairs, not the lift", how: "Every time there is a choice." }, ar: { title: "الدرج بدل المصعد", how: "في كل مرة يتاح لك الاختيار." } },
  { id: "sleep", emoji: "🌙", goal: 5, en: { title: "In bed by your bedtime", how: "Lights off within 15 minutes of it." }, ar: { title: "في السرير في موعد النوم", how: "أطفئ الضوء خلال ربع ساعة منه." } },
  { id: "slow", emoji: "🍽️", goal: 5, en: { title: "Eat slower", how: "Put the spoon down between bites at dinner." }, ar: { title: "كُل ببطء", how: "ضع الملعقة بين اللقمات في العشاء." } },
  { id: "kind", emoji: "💌", goal: 4, en: { title: "One kind message", how: "To someone you love or a friend. Short is fine." }, ar: { title: "رسالة لطيفة واحدة", how: "لشخص تحبه أو لصديق. القصيرة تكفي." } },
  { id: "speech", emoji: "🎤", goal: 3, en: { title: "Say your speech out loud", how: "Once through, in Care under Groom. The mirror counts as an audience." }, ar: { title: "اقرأ كلمتك بصوت مسموع", how: "مرة واحدة، في العناية ضمن العريس. والمرآة تُحتسب جمهورًا." } },
  { id: "tall", emoji: "🧍", goal: 5, en: { title: "Stand tall", how: "Shoulders back, chin level, every time you pass a mirror." }, ar: { title: "قف مستقيمًا", how: "الكتفان للخلف والرأس مستقيم، كلما مررت بمرآة." } },
  { id: "protein", emoji: "🍳", goal: 5, retired: true, en: { title: "Protein at breakfast", how: "Eggs, laban or cheese before anything sweet." }, ar: { title: "بروتين في الفطور", how: "بيض أو لبن أو جبن قبل أي شيء حلو." } },
  { id: "early", emoji: "⏰", goal: 4, en: { title: "Same wake-up time", how: "Even on Friday. Within half an hour of your usual." }, ar: { title: "موعد الاستيقاظ نفسه", how: "حتى يوم الجمعة، في حدود نصف ساعة من موعدك المعتاد." } },
  { id: "sun", emoji: "☀️", goal: 4, en: { title: "Ten minutes of daylight", how: "Morning light helps you sleep at night." }, ar: { title: "عشر دقائق في ضوء النهار", how: "ضوء الصباح يساعدك على النوم ليلًا." } },
  { id: "dance", emoji: "💃", goal: 4, en: { title: "Dance one song a day", how: "Dabke in the living room counts. Log it in Care under Groom." }, ar: { title: "ارقص أغنية واحدة يوميًا", how: "الدبكة في غرفة الجلوس تُحتسب. سجّلها في العناية ضمن العريس." } },
];

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

/** Weeks since a fixed Saturday, so every week gets the next challenge in turn. */
function weekIndex(weekStart: Day): number {
  const diff = daysBetween("2026-01-03", weekStart);
  return Number.isFinite(diff) ? Math.floor(diff / 7) : 0;
}

export function challengeFor(day: Day, swaps = 0): { challenge: Challenge; weekStart: Day; days: Day[] } {
  const safeDay = ISO_DAY.test(day) ? day : "2026-01-03";
  const safeSwaps = Number.isFinite(swaps) ? Math.trunc(swaps) : 0;
  const weekStart = weekStartOf(safeDay);
  const n = CHALLENGES.length;
  let i = (((weekIndex(weekStart) + safeSwaps * 5) % n) + n) % n;
  // A retired challenge never comes up again: its week takes the next one in turn.
  while (CHALLENGES[i].retired) i = (i + 1) % n;
  return { challenge: CHALLENGES[i], weekStart, days: Array.from({ length: 7 }, (_, k) => addDays(weekStart, k)) };
}

/** How many saved weeks reached their challenge's goal. */
export function challengesWon(saved: readonly { day: string | null; data: Record<string, unknown> }[]): number {
  return saved.filter((e) => {
    if (!e.day || !ISO_DAY.test(e.day)) return false;
    const swaps = typeof e.data.swaps === "number" && Number.isFinite(e.data.swaps) ? e.data.swaps : 0;
    const { challenge, days } = challengeFor(e.day, swaps);
    return ticked(e.data.days, days).length >= challenge.goal;
  }).length;
}

/** Days ticked this week, kept to the week and without repeats. */
export function ticked(saved: unknown, days: Day[]): Day[] {
  if (!Array.isArray(saved)) return [];
  return [...new Set(saved.filter((d): d is Day => typeof d === "string" && days.includes(d)))].sort();
}

export function toggleDay(list: Day[], day: Day): Day[] {
  return list.includes(day) ? list.filter((d) => d !== day) : [...list, day].sort();
}
