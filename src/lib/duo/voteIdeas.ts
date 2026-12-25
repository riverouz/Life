import type { Lang } from "../i18n";
import type { Vote } from "./types";

type Idea = { q: readonly [string, string]; a: readonly [string, string]; b: readonly [string, string] };
/** Votes that need no typing: a question and its two sides, in English and Arabic. */
export const IDEAS: readonly Idea[] = [
  { q: ["Dinner on Friday?", "أين نتعشى يوم الجمعة؟"], a: ["At home", "في البيت"], b: ["Out", "في مطعم"] },
  { q: ["Which wedding cake?", "أي كعكة للزفاف؟"], a: ["Chocolate", "الشوكولاتة"], b: ["Vanilla", "الفانيلا"] },
  { q: ["Where to, for the honeymoon?", "أين نقضي شهر العسل؟"], a: ["The sea", "عند البحر"], b: ["The mountains", "في الجبال"] },
  { q: ["Which film tonight?", "أي فيلم نشاهد الليلة؟"], a: ["A funny one", "فيلم مضحك"], b: ["A scary one", "فيلم مخيف"] },
  { q: ["Colours for the hall?", "ما ألوان القاعة؟"], a: ["White and gold", "الأبيض والذهبي"], b: ["White and pink", "الأبيض والوردي"] },
  { q: ["Something sweet tonight?", "ماذا نأكل من الحلوى الليلة؟"], a: ["Kunafa", "الكنافة"], b: ["Ice cream", "المثلجات"] },
  { q: ["The morning after the wedding?", "كيف نبدأ أول صباح بعد الزفاف؟"], a: ["Sleep in", "بنوم طويل"], b: ["Breakfast out", "بفطور في الخارج"] },
  { q: ["Our living room?", "كيف تكون غرفة الجلوس؟"], a: ["Light colours", "بألوان فاتحة"], b: ["Dark colours", "بألوان داكنة"] },
  { q: ["A free evening together?", "كيف نقضي مساءً حرًا؟"], a: ["A long walk", "بمشي طويل"], b: ["Games at home", "بألعاب في البيت"] },
  { q: ["The first dance?", "كيف تكون الرقصة الأولى؟"], a: ["Slow", "هادئة"], b: ["Lively", "مرحة"] },
];

/** The ones not asked yet, another one first each day. */
export function voteIdeas(day: string, lang: Lang, votes: readonly Pick<Vote, "title">[]): { q: string; a: string; b: string }[] {
  const l = lang === "ar" ? 1 : 0, asked = new Set(votes.map((v) => v.title.trim()));
  const left = IDEAS.filter((x) => !x.q.some((t) => asked.has(t)));
  if (!left.length) return [];
  const from = Math.floor(Date.parse(day) / 86_400_000) % left.length;
  return [...left.slice(from), ...left.slice(0, from)].map((x) => ({ q: x.q[l], a: x.a[l], b: x.b[l] }));
}
