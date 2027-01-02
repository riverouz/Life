import { daysBetween } from "../dates";
import { shuffled } from "./games/types";
import type { Lang } from "./types";

/** "who" is answered by tapping one of the two; "say" is a line of your own. */
export type Question = { kind: "who" | "say"; en: string; ar: string };
const who = (en: string, ar: string): Question => ({ kind: "who", en, ar });
const own = (en: string, ar: string): Question => ({ kind: "say", en, ar });

export const QUESTIONS: readonly Question[] = [
  who("Who cries first at the wedding?", "أيّكما سيبكي أولًا في الزفاف؟"),
  who("Who takes longer to get ready?", "أيّكما يستغرق وقتًا أطول ليستعد؟"),
  who("Who said it first?", "أيّكما قالها أولًا؟"),
  who("Who is more stubborn?", "أيّكما أعند من الآخر؟"),
  who("Who gets lost with the map open?", "أيّكما يضيع والخريطة أمامه؟"),
  who("Who falls asleep during the film?", "أيّكما ينام في منتصف الفيلم؟"),
  who("Who steals the blanket?", "أيّكما سيستولي على الغطاء؟"),
  who("Who makes better tea?", "أيّكما يُعدّ شايًا أفضل؟"),
  who("Who apologises first?", "أيّكما يعتذر أولًا؟"),
  who("Who spends more without saying?", "أيّكما ينفق أكثر دون أن يخبر الآخر؟"),
  who("Who would survive a week with no phone?", "أيّكما يصمد أسبوعًا بلا هاتف؟"),
  who("Who eats the last piece?", "أيّكما يأكل القطعة الأخيرة؟"),
  who("Who is the better driver?", "أيّكما أمهر في القيادة؟"),
  who("Who dances first on the day?", "أيّكما سيرقص أولًا في الزفاف؟"),
  who("Who keeps a secret better?", "أيّكما أحفظ للسر؟"),
  who("Who starts the silly arguments?", "أيّكما يبدأ الجدالات السخيفة؟"),
  who("Who forgets where the keys are?", "أيّكما ينسى مكان المفاتيح؟"),
  who("Who will the kids go to for a yes?", "إلى أيّكما سيلجأ الأطفال ليسمعوا كلمة نعم؟"),
  who("Who laughs at their own jokes?", "أيّكما يضحك على نكاته؟"),
  who("Who wakes up in a better mood?", "أيّكما يستيقظ بمزاج أفضل؟"),
  who("Who was more nervous when you first met?", "أيّكما كان أكثر توترًا في لقائكما الأول؟"),
  who("Who cooks on a tired evening?", "أيّكما يطبخ في مساء متعب؟"),
  who("Who takes more photos?", "أيّكما يلتقط صورًا أكثر؟"),
  who("Who would win a cooking show?", "أيّكما يفوز في مسابقة طبخ؟"),
  who("Who packs too much?", "أيّكما يحمل أمتعة أكثر من اللازم؟"),
  who("Who checks the door twice at night?", "أيّكما يتأكد من الباب مرتين ليلًا؟"),
  who("Who remembers dates better?", "أيّكما أفضل في تذكّر المواعيد؟"),
  who("Who is braver with spiders?", "أيّكما أشجع أمام العناكب؟"),
  who("Who reads the message and forgets to answer?", "أيّكما يقرأ الرسالة وينسى الرد؟"),
  who("Who sings louder in the car?", "أيّكما يغني بصوت أعلى في السيارة؟"),
  who("Who will choose the sofa?", "أيّكما سيختار الأريكة؟"),
  who("Who gets hungry and angry?", "أيّكما يغضب عندما يجوع؟"),
  who("Who fell first?", "أيّكما وقع في الحب أولًا؟"),
  who("Who would talk to a stranger first?", "أيّكما يبدأ الحديث مع الغرباء؟"),
  who("Who is tidier, honestly?", "أيّكما أكثر ترتيبًا بصراحة؟"),
  own("What did you notice first about me?", "ما أول ما لفت انتباهك فيّ؟"),
  own("What song has to play at the wedding?", "أي أغنية يجب أن تُسمع في الزفاف؟"),
  own("Where do we go the first weekend after?", "إلى أين نذهب في أول عطلة بعد الزفاف؟"),
  own("What do I do that always makes you laugh?", "ما الذي أفعله فيضحكك دائمًا؟"),
  own("One meal for the rest of our life?", "وجبة واحدة لبقية حياتنا؟"),
  own("What habit of mine should never change?", "أي عادة من عاداتي يجب ألا تتغير؟"),
  own("What are you most looking forward to?", "ما أكثر شيء تتطلع إليه نفسك؟"),
  own("What colour is our bedroom?", "ما لون غرفة نومنا؟"),
  own("What would our cat be called?", "ماذا نسمّي قطتنا؟"),
  own("Best day of ours so far?", "ما أجمل يوم لنا حتى الآن؟"),
  own("What did you almost not tell me?", "ما السر الذي كاد يبقى مخفيًا عني؟"),
  own("What is one rule for our home?", "ما القاعدة الأولى في بيتنا؟"),
  own("Which country do we see first?", "أي بلد نزوره أولًا؟"),
  own("What smell reminds you of me?", "أي رائحة تذكّرك بي؟"),
  own("What will we still be laughing about in ten years?", "على ماذا سنظل نضحك بعد عشر سنوات؟"),
  own("What do I say too often?", "ما الكلمة التي أكررها كثيرًا؟"),
  own("What should we learn together?", "ما الذي ينبغي أن نتعلمه معًا؟"),
  own("What is the perfect Friday?", "كيف يكون يوم الجمعة المثالي؟"),
  own("What made you smile today?", "ما الذي رسم ابتسامة على وجهك اليوم؟"),
  own("If we opened a shop, what would it sell?", "لو افتتحنا متجرًا، فماذا سيبيع؟"),
  own("What would you save first from a fire?", "ما أول شيء يجب إنقاذه من حريق؟"),
  own("What three words describe us?", "ما الكلمات الثلاث التي تصفنا؟"),
  own("What is my superpower?", "ما قدرتي الخارقة؟"),
  own("What do we eat on a rainy night?", "ماذا نأكل في ليلة ماطرة؟"),
  own("What did you think after our first talk?", "بماذا فكّرت بعد حديثنا الأول؟"),
  own("What is the bravest thing I've done?", "ما أشجع شيء فعلته أنا؟"),
  own("What are we terrible at?", "ما الشيء الذي لا نجيده أبدًا؟"),
  own("What should I wear more often?", "ما الذي ينبغي أن أرتديه أكثر؟"),
  own("What is your favourite photo of us?", "ما صورتك المفضلة لنا؟"),
  own("What tradition do we start this year?", "أي تقليد نبدأه هذا العام؟"),
  own("What would our film be called?", "ما عنوان الفيلم الذي يحكي قصتنا؟"),
  own("What do you miss when I'm away?", "ما الذي تفتقده نفسك في غيابي؟"),
  own("What small thing did I do that you kept thinking about?", "ما الشيء الصغير الذي فعلته وبقي في ذهنك؟"),
  own("What snack must always be at home?", "أي وجبة خفيفة يجب ألا تغيب عن البيت؟"),
  own("What are you proud of this week?", "ما الذي يستحق الفخر هذا الأسبوع؟"),
];

/** The same question on both phones: the bank is shuffled once per couple and walked a day at a time. */
export function questionFor(coupleId: string, day: string): Question {
  let seed = 7;
  for (const ch of coupleId) seed = (Math.imul(seed, 31) + ch.charCodeAt(0)) | 0;
  const rawN = daysBetween("2026-12-01", day);
  const n = Number.isFinite(rawN) ? rawN : 0;
  const lap = Math.floor(n / QUESTIONS.length);
  return shuffled(QUESTIONS, seed + lap)[((n % QUESTIONS.length) + QUESTIONS.length) % QUESTIONS.length];
}
export const questionText = (q: Question, lang: Lang): string => q[lang];
