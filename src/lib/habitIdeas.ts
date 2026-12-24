import type { Habit, HabitKind } from "./db";
import type { Lang } from "./i18n";

/** Ready-made habits, small enough to keep, in the groups people look for them. */
export type Idea = { art: string; name: readonly [en: string, ar: string]; at?: string; days?: string; everyN?: number; kind?: HabitKind };
export type IdeaGroup = { id: string; art: string; name: readonly [en: string, ar: string]; ideas: readonly Idea[] };
const supp = (art: string, en: string, ar: string, at: string): Idea => ({ art, name: [en, ar], at, kind: "supplement" });

export const IDEAS: readonly IdeaGroup[] = [
  { id: "body", art: "💪", name: ["Body", "الجسم"], ideas: [
    { art: "🚶", name: ["5-minute walk", "مشي 5 دقائق"] }, { art: "👟", name: ["8,000 steps", "8,000 خطوة"] }, { art: "💧", name: ["Finished my water bottle", "أنهيت قنينة الماء"] }, { art: "🤸", name: ["Stretch for 5 minutes", "تمدد 5 دقائق"], at: "08:00" },
    { art: "🏋️", name: ["Gym", "النادي"], days: "135" }, { art: "🥗", name: ["Healthy meal", "وجبة صحية"] }, { art: "🥤", name: ["No sugary drinks", "بلا مشروبات سكرية"] }, { art: "🍎", name: ["Eat a fruit", "أكل فاكهة"] },
  ] },
  { id: "sleep", art: "🌙", name: ["Sleep", "النوم"], ideas: [
    { art: "🌙", name: ["In bed by midnight", "في السرير قبل منتصف الليل"], at: "23:30" }, { art: "📵", name: ["No phone in bed", "بلا هاتف في السرير"], at: "23:00" }, { art: "⏰", name: ["Up without snoozing", "الاستيقاظ من أول منبه"], at: "07:00" }, { art: "☕", name: ["No coffee after 4", "بلا قهوة بعد الرابعة"], at: "16:00" },
  ] },
  { id: "mind", art: "🧠", name: ["Mind", "الذهن"], ideas: [
    { art: "📖", name: ["Read 10 pages", "قراءة 10 صفحات"] }, { art: "☀️", name: ["10 minutes outside", "10 دقائق في الخارج"] }, { art: "✍️", name: ["Write three lines", "كتابة ثلاثة أسطر"], at: "22:00" }, { art: "🧘", name: ["Five calm breaths", "خمسة أنفاس هادئة"] }, { art: "🗣️", name: ["Learn 5 new words", "تعلّم 5 كلمات جديدة"] }, { art: "🎨", name: ["Make something", "صنع شيء باليد"], days: "56" },
  ] },
  { id: "two", art: "💞", name: ["Us two", "نحن الاثنان"], ideas: [
    { art: "💌", name: ["One kind message", "رسالة لطيفة واحدة"] }, { art: "📞", name: ["Call each other", "مكالمة بيننا"], at: "21:00" }, { art: "🙏", name: ["Say thank you for something", "شكر على شيء ما"] }, { art: "🚶‍♀️", name: ["Walk together", "مشي معًا"], days: "5" }, { art: "🍿", name: ["Date night", "سهرة لنا"], days: "4" }, { art: "💍", name: ["One wedding job", "مهمة واحدة للزفاف"], days: "0246" },
  ] },
  { id: "faith", art: "🤲", name: ["Faith", "العبادة"], ideas: [
    { art: "🕌", name: ["Prayers on time", "الصلاة في وقتها"] }, { art: "📿", name: ["Morning remembrance", "أذكار الصباح"], at: "07:30" }, { art: "📗", name: ["Read a page of Quran", "قراءة صفحة من القرآن"] }, { art: "🤲", name: ["A prayer for us both", "دعاء لنا نحن الاثنين"] }, { art: "🎁", name: ["Give a little", "صدقة صغيرة"], days: "5" },
  ] },
  { id: "home", art: "🧺", name: ["Home", "البيت"], ideas: [
    { art: "🛏️", name: ["Make the bed", "ترتيب السرير"], at: "08:00" }, { art: "🧹", name: ["Tidy for 10 minutes", "ترتيب 10 دقائق"], at: "20:00" }, { art: "🧺", name: ["Laundry", "الغسيل"], days: "6" }, { art: "🍳", name: ["Cook at home", "الطبخ في البيت"] }, { art: "🪴", name: ["Water the plants", "سقي النباتات"], everyN: 3 }, { art: "💸", name: ["Nothing I don't need", "بلا مشتريات زائدة"] },
  ] },
  { id: "care", art: "🧴", name: ["Care", "العناية"], ideas: [
    { art: "🪥", name: ["Brush and floss", "تفريش الأسنان والخيط"], at: "22:30" }, { art: "🧴", name: ["Skincare", "العناية بالبشرة"], at: "22:00" }, { art: "🧢", name: ["Sunscreen", "واقي الشمس"], at: "08:30" }, { art: "💇", name: ["Hair care", "العناية بالشعر"], days: "26" }, { art: "🎵", name: ["One song just for me", "أغنية واحدة لي"] },
  ] },
  { id: "supp", art: "💊", name: ["Supplements", "المكمّلات"], ideas: [
    supp("☀️", "Vitamin D", "فيتامين د", "09:00"), supp("🐟", "Omega 3", "أوميغا 3", "13:00"), supp("💊", "Multivitamin", "فيتامينات متعددة", "09:00"), supp("🌙", "Magnesium", "مغنيسيوم", "21:30"), supp("💪", "Creatine", "كرياتين", "09:00"), supp("🥤", "Whey protein", "بروتين مصل اللبن", "13:00"), supp("🩸", "Iron", "حديد", "11:00"),
  ] },
];
export const nameOfIdea = (i: Pick<Idea, "name">, lang: Lang): string => i.name[lang === "ar" ? 1 : 0];
/** Ideas that aren't on the list yet, whichever language they were added in. */
export function ideasFor(g: IdeaGroup, have: readonly Pick<Habit, "name" | "archived">[]): readonly Idea[] {
  const on = new Set(have.filter((h) => !h.archived).map((h) => h.name.trim().toLowerCase()));
  return g.ideas.filter((i) => !i.name.some((n) => on.has(n.toLowerCase())));
}
