import { shuffled } from "./games/types";
import type { Game, Lang, Member, Quiz } from "./types";

/**
 * Who knows who: six questions with a few answers each. Each says what's true for themselves and
 * what the other one will say. A point for every right guess, counted once both are in.
 */
export const ASKS = 6;
export type Ask = { en: string; ar: string; is: readonly (readonly [en: string, ar: string])[] };
const ask = (en: string, ar: string, ...is: [string, string][]): Ask => ({ en, ar, is });

export const BANK: readonly Ask[] = [
  ask("Morning drink", "مشروب الصباح", ["Tea", "الشاي"], ["Coffee", "القهوة"], ["Milk", "الحليب"], ["Just water", "الماء فقط"]),
  ask("Friday lunch", "غداء الجمعة", ["Dolma", "الدولمة"], ["Kebab", "الكباب"], ["Masgouf", "المسكوف"], ["Biryani", "البرياني"]),
  ask("A free evening", "أمسية بلا مواعيد", ["A film", "فيلم"], ["A long drive", "جولة بالسيارة"], ["Friends", "الأصدقاء"], ["Early sleep", "النوم مبكرًا"]),
  ask("The best season", "أجمل الفصول", ["Spring", "الربيع"], ["Summer", "الصيف"], ["Autumn", "الخريف"], ["Winter", "الشتاء"]),
  ask("The dream trip", "رحلة الأحلام", ["Istanbul", "إسطنبول"], ["The Maldives", "المالديف"], ["Paris", "باريس"], ["The mountains", "الجبال"]),
  ask("After an argument", "بعد الخلاف", ["Talks at once", "الكلام فورًا"], ["Goes quiet", "الصمت"], ["Makes a joke", "المزاح"], ["Sends food", "إرسال طعام"]),
  ask("A small fear", "خوف صغير", ["Spiders", "العناكب"], ["Heights", "المرتفعات"], ["The dark", "الظلام"], ["The dentist", "طبيب الأسنان"]),
  ask("The sweet to share", "حلوى نتقاسمها", ["Baklava", "البقلاوة"], ["Kunafa", "الكنافة"], ["Ice cream", "المثلجات"], ["Chocolate", "الشوكولاتة"]),
  ask("The best present", "أجمل هدية", ["Something handmade", "شيء مصنوع باليد"], ["A perfume", "عطر"], ["A surprise trip", "رحلة مفاجئة"], ["A long letter", "رسالة طويلة"]),
  ask("On the phone, most of all", "أكثر ما يشغل الهاتف", ["Videos", "المقاطع"], ["Chatting", "الدردشة"], ["Games", "الألعاب"], ["News", "الأخبار"]),
  ask("Ready to leave the house", "الاستعداد للخروج", ["Five minutes", "خمس دقائق"], ["Half an hour", "نصف ساعة"], ["An hour", "ساعة"], ["Always late", "التأخر دائمًا"]),
  ask("The seat in the car", "المقعد في السيارة", ["Driving", "القيادة"], ["By the window", "قرب النافذة"], ["Running the music", "اختيار الموسيقى"], ["Asleep", "النوم"]),
  ask("The part of the wedding to look forward to", "أجمل لحظة في الزفاف", ["The entrance", "الدخول"], ["The dance", "الرقص"], ["The food", "الطعام"], ["Going home", "العودة إلى البيت"]),
  ask("The kitchen job", "مهمة المطبخ", ["Cooking", "الطبخ"], ["Washing up", "غسل الصحون"], ["Tasting", "التذوق"], ["Ordering in", "طلب الطعام"]),
  ask("A pet at home", "حيوان أليف في البيت", ["A cat", "قطة"], ["A bird", "طائر"], ["Fish", "أسماك"], ["None, thank you", "لا شيء"]),
  ask("Saturday morning", "صباح السبت", ["Up with the sun", "الاستيقاظ مع الشمس"], ["Up at ten", "الاستيقاظ في العاشرة"], ["Up at noon", "الاستيقاظ ظهرًا"], ["Up, but in bed", "البقاء في السرير"]),
  ask("The colour for the living room", "لون غرفة الجلوس", ["White", "الأبيض"], ["Green", "الأخضر"], ["Blue", "الأزرق"], ["Something bold", "لون جريء"]),
  ask("When something breaks", "عندما يتعطل شيء", ["Fixes it alone", "إصلاحه بلا مساعدة"], ["Calls someone", "الاتصال بخبير"], ["Watches a video", "مشاهدة شرح"], ["Buys a new one", "شراء بديل"]),
  ask("The superpower", "القدرة الخارقة", ["Flying", "الطيران"], ["Reading minds", "قراءة الأفكار"], ["Being invisible", "الاختفاء"], ["Stopping time", "إيقاف الزمن"]),
  ask("Spending without thinking", "الإنفاق دون تفكير", ["Food", "الطعام"], ["Clothes", "الملابس"], ["Gadgets", "الأجهزة"], ["Presents", "الهدايا"]),
  ask("In a crowd", "وسط الزحام", ["Talks to everyone", "الحديث مع الجميع"], ["Finds one person", "البقاء مع شخص واحد"], ["Finds the food", "البحث عن الطعام"], ["Finds the door", "البحث عن الباب"]),
  ask("The film to pick", "الفيلم المختار", ["Comedy", "كوميدي"], ["Romance", "رومانسي"], ["Action", "حركة"], ["Horror", "رعب"]),
  ask("The honeymoon bag", "حقيبة شهر العسل", ["Half empty", "نصف فارغة"], ["Just right", "مرتبة ومناسبة"], ["Two bags", "حقيبتان"], ["Packed that morning", "تُجهز في اللحظة الأخيرة"]),
  ask("The snack at midnight", "وجبة منتصف الليل", ["Crisps", "رقائق البطاطس"], ["Fruit", "الفاكهة"], ["Bread and cheese", "الخبز والجبن"], ["Yesterday's dinner", "بقايا العشاء"]),
  ask("What wins a smile", "أسرع طريق إلى الابتسامة", ["A kind word", "كلمة لطيفة"], ["A joke", "نكتة"], ["Something sweet", "حلوى"], ["A little time together", "وقت معًا"]),
  ask("Weather for a walk", "طقس المشي", ["Sun", "الشمس"], ["Rain", "المطر"], ["Snow", "الثلج"], ["Any, if it's short", "أي طقس إن كان قصيرًا"]),
  ask("The house rule", "قاعدة البيت", ["Shoes off", "خلع الأحذية"], ["No phones at dinner", "لا هواتف على العشاء"], ["Never sleep angry", "لا نوم على خصام"], ["Tea after every meal", "الشاي بعد كل وجبة"]),
  ask("At a party", "في الحفلات", ["First to dance", "أول من يرقص"], ["Last to leave", "آخر من يغادر"], ["Takes the photos", "التقاط الصور"], ["Next to the cake", "الوقوف قرب الكعكة"]),
  ask("The message at noon", "رسالة الظهيرة", ["Did you eat?", "ماذا عن الغداء؟"], ["A sticker", "ملصق"], ["A photo", "صورة"], ["Nothing, busy", "لا شيء بسبب العمل"]),
  ask("The gift for the parents", "هدية الوالدين", ["Sweets", "الحلويات"], ["Flowers", "الورد"], ["Something for the house", "شيء للبيت"], ["A long visit", "زيارة طويلة"]),
  ask("The first thing in the new home", "أول شيء في البيت الجديد", ["The bed", "السرير"], ["The kettle", "إبريق الشاي"], ["The television", "التلفاز"], ["The internet", "الإنترنت"]),
  ask("When it's cold", "عندما يشتد البرد", ["A thick blanket", "بطانية سميكة"], ["Soup", "الحساء"], ["The heater", "المدفأة"], ["Never cold", "لا برد أبدًا"]),
  ask("The sport to watch", "رياضة المشاهدة", ["Football", "كرة القدم"], ["Tennis", "التنس"], ["Races", "السباقات"], ["None at all", "لا رياضة"]),
  ask("Lost on the way", "عند الضياع في الطريق", ["Asks someone", "سؤال أحد المارة"], ["Opens the map", "فتح الخريطة"], ["Insists it's right", "الإصرار على الطريق"], ["Enjoys it", "الاستمتاع بالطريق"]),
  ask("The favourite meal of the day", "الوجبة المفضلة", ["Breakfast", "الفطور"], ["Lunch", "الغداء"], ["Dinner", "العشاء"], ["Everything between", "ما بين الوجبات"]),
  ask("A million to spend in a day", "مليون لإنفاقه في يوم", ["Travel", "السفر"], ["The house", "البيت"], ["The family", "العائلة"], ["Saved, quietly", "ادخاره بهدوء"]),
  ask("The music in the car", "موسيقى السيارة", ["Old songs", "أغانٍ قديمة"], ["New hits", "أحدث الأغاني"], ["Quiet music", "موسيقى هادئة"], ["Talking instead", "الحديث بدلًا منها"]),
  ask("The habit to lose", "عادة يجب تركها", ["Late nights", "السهر"], ["The phone", "الهاتف"], ["Sugar", "السكر"], ["Being late", "التأخر"]),
  ask("On a tired day", "في يوم متعب", ["Sleep", "النوم"], ["A bath", "حمام دافئ"], ["Someone to listen", "من يصغي"], ["Something to eat", "شيء يؤكل"]),
  ask("The best photo", "أجمل الصور", ["Laughing", "الضحك"], ["From the side", "من الجانب"], ["In a mirror", "أمام المرآة"], ["Not in it", "خلف الكاميرا"]),
  ask("In ten years", "بعد عشر سنوات", ["A garden", "حديقة"], ["A shop of our own", "متجر خاص"], ["A house by water", "بيت قرب الماء"], ["Far, far away", "مكان بعيد جدًا"]),
  ask("The flower", "الزهرة", ["Rose", "الورد"], ["Jasmine", "الياسمين"], ["Tulip", "التوليب"], ["A cactus", "الصبار"]),
  ask("Trying new food", "تجربة طعام جديد", ["First in line", "بحماس"], ["One small bite", "لقمة صغيرة"], ["After someone else", "بعد أن يجربه غيري"], ["Never", "أبدًا"]),
  ask("The word said most", "أكثر الكلمات تكرارًا", ["Tomorrow", "غدًا"], ["Wait", "انتظار"], ["Fine", "حسنًا"], ["Hungry", "جوع"]),
  ask("Shopping for clothes", "شراء الملابس", ["In and out", "بسرعة"], ["Tries everything", "تجربة كل شيء"], ["Online", "عبر الإنترنت"], ["Someone else picks", "ترك الاختيار لغيري"]),
  ask("The thing never left behind", "شيء لا يُنسى في البيت", ["The phone", "الهاتف"], ["The keys", "المفاتيح"], ["A perfume", "العطر"], ["Something, always", "النسيان عادة"]),
  ask("Under pressure", "تحت الضغط", ["Calm", "الهدوء"], ["Talks a lot", "كثرة الكلام"], ["Cleans the house", "ترتيب البيت"], ["Eats", "الأكل"]),
  ask("The bread", "الخبز", ["Samoon", "الصمون"], ["Tannour bread", "خبز التنور"], ["Toast", "التوست"], ["No bread", "بلا خبز"]),
];

/** The same six on both phones, and none again until the whole bank has been round. */
export function asksFor(couple: string, n: number): Ask[] {
  let seed = 11;
  for (const ch of couple) seed = (Math.imul(seed, 31) + ch.charCodeAt(0)) | 0;
  const a = n * ASKS;
  return Array.from({ length: ASKS }, (_, i) => shuffled(BANK, seed + Math.floor((a + i) / BANK.length))[(a + i) % BANK.length]);
}
export const askText = (q: Ask, lang: Lang): string => q[lang];
export const answerText = (q: Ask, i: number, lang: Lang): string => q.is[i]?.[lang === "ar" ? 1 : 0] ?? "";

export type Said = { own: number[]; guess: number[] };
export const pack = (s: Said): string => `${s.own.join("")}|${s.guess.join("")}`;
export function unpack(body: string | null | undefined): Said | null {
  if (!body || !/^[0-3]{6}\|[0-3]{6}$/.test(body)) return null;
  const [own, guess] = body.split("|").map((x) => [...x].map(Number));
  return { own, guess };
}
/** Which of my guesses were right. */
export const rightOnes = (me: Said, them: Said): boolean[] => me.guess.map((g, i) => g === them.own[i]);
export const points = (me: Said, them: Said): number => rightOnes(me, them).filter(Boolean).length;

/** As a row among the other games, so the list, the score and the album need no special case. */
export function quizGames(list: readonly Quiz[], members: readonly Member[]): Game[] {
  const user = (seat: 0 | 1 | null) => members.find((m) => m.seat === seat)?.user_id ?? null;
  return list.map((q) => ({
    id: q.id, kind: "know", seed: q.n, first: user(q.by) ?? "", moves: Number(!!q.mine) + Number(q.theirs_in),
    over_at: q.done_at, winner: user(q.winner), created_at: q.created_at, moved_at: q.done_at ?? q.in_at ?? q.created_at,
  }));
}
