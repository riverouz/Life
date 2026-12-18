import type { Day } from "./dates";

export type TipTab = "fuel" | "mind" | "sleep" | "groom";
type Tip = { en: string; ar: string };

/** One small, practical tip a day for each Care tab. Gentle, never extreme. */
export const TIPS: Record<TipTab, Tip[]> = {
  fuel: [
    { en: "Start lunch with salad or soup. You'll eat less of the heavy part without trying.", ar: "ابدي الغدا بسلطة أو شوربة. راح تاكل أقل من الثقيل بدون ما تحس." },
    { en: "Half the plate vegetables, a quarter rice or bread, a quarter meat. Same dishes, lighter day.", ar: "نص الماعون خضرة، ربع تمن أو خبز، ربع لحم. نفس الأكل، يوم أخف." },
    { en: "Thirsty often feels like hungry. Have a glass of water and wait ten minutes.", ar: "العطش أحياناً يبين جوع. اشرب كاس ماي واستنى عشر دقايق." },
    { en: "Protein in your first meal, like eggs or laban, keeps the snacks quiet later.", ar: "البروتين بأول وجبة، مثل البيض أو اللبن، يسكّت الجوعة بعدين." },
    { en: "Sweet tea adds up. Try one sugar less this week, then one less again.", ar: "الچاي الحلو يتجمّع. جرّب ملعقة شكر أقل هالأسبوع، وبعدين أقل بعد." },
    { en: "Eat slowly at family dinners. Put the spoon down between bites and enjoy the talk.", ar: "اكل على راحتك بعزايم الأهل. نزّل الملعقة بين لقمة ولقمة واستانس بالسوالف." },
    { en: "Keep fruit where you can see it, and the sweets where you can't.", ar: "خلّي الفواكه قدام عينك، والحلويات بمكان ما تشوفه." },
    { en: "Grilled beats fried: tikka and kebab over the fryer. Same taste family, far less oil.", ar: "المشوي أحسن من المقلي: تكة وكباب بدل القلي. نفس الطعم، وزيت أقل بهواية." },
    { en: "Watch the drinks: juice and soda carry sugar you don't feel. Water or laban instead.", ar: "انتبه للمشروبات: العصير والغازي بيهن شكر ما تحسه. ماي أو لبن بدالهن." },
    { en: "Eat dinner at the table, not in front of a screen. You'll notice when you're full.", ar: "تعشّى على الميز، مو گدام الشاشة. راح تحس من تشبع." },
    { en: "One handful of nuts is a snack. The whole bag is a meal.", ar: "كمشة كرزات وحدة سناك. الكيس كله وجبة." },
    { en: "Plan tomorrow's lunch tonight. Hungry decisions are rarely light ones.", ar: "خطّط لغدا باچر من الليلة. قرارات الجوعان نادراً تكون خفيفة." },
  ],
  mind: [
    { en: "Wedding plans feel lighter written down. Empty your head into the journal for two minutes.", ar: "ترتيبات العرس تخف لمن تنكتب. فرّغ راسك بالمذكرات دقيقتين." },
    { en: "Breathe out longer than you breathe in. It tells your body it's safe.", ar: "طلّع نفسك أطول من ما تسحبه. هذا يگول لجسمك كلشي تمام." },
    { en: "Pick one thing today that only you can do, and let the rest wait or go to someone else.", ar: "اختار شي واحد اليوم بس إنت تگدر تسويه، والباقي يصبر أو تنطيه لغيرك." },
    { en: "A ten-minute walk outside resets a heavy mood better than scrolling.", ar: "مشية عشر دقايق برّا تصفّي المزاج أحسن من التقليب بالموبايل." },
    { en: "Call someone who makes you laugh. Good company is part of getting ready too.", ar: "اتصل بأحد يضحكك. اللمّة الحلوة جزء من التحضير هم." },
    { en: "When a worry repeats, ask: can I do something about it today? If not, park it.", ar: "إذا رجع نفس القلق، اسأل: أگدر أسوي شي بيه اليوم؟ إذا لا، أجّله." },
    { en: "Write one thing you're grateful for about her. Maybe tell her too.", ar: "اكتب شي واحد تحبه بيها، ويمكن تگلها إياه هم." },
    { en: "Say no to one thing this week that isn't yours to carry.", ar: "گول لا لشي واحد هالأسبوع مو إلك تشيله." },
    { en: "Before sleep, think of three good things from today. Small ones count.", ar: "قبل لا تنام، تذكّر ثلث أشياء حلوة صارت اليوم. الصغيرة تنحسب." },
    { en: "Getting ready is a lot. It's fine to take a day off from thinking about it.", ar: "التحضير هواية. عادي تاخذ يوم عطلة من التفكير بيه." },
    { en: "When your head is busy, move your body. Even the stairs help.", ar: "من يكون راسك مشغول، حرّك جسمك. حتى الدرج يفيد." },
    { en: "Ask for help early. People like being part of your wedding.", ar: "اطلب مساعدة من وقت. الناس تحب تكون جزء من عرسك." },
  ],
  sleep: [
    { en: "Same wake-up time every day, even Fridays. It's the strongest sleep habit there is.", ar: "نفس وقت الگعدة كل يوم، حتى الجمعة. هاي أقوى عادة للنوم." },
    { en: "Morning light in the first hour helps you fall asleep that night.", ar: "ضوء الصبح بأول ساعة يساعدك تنام بالليل." },
    { en: "Keep the bedroom cool and dark. A little cold sleeps better than warm.", ar: "خلّي الغرفة باردة ومظلمة. البرودة الخفيفة أحسن للنوم من الحر." },
    { en: "No caffeine after the afternoon. It stays in you longer than you'd think.", ar: "ماكو كافيين بعد العصر. يبقى بجسمك أكثر من ما تتوقع." },
    { en: "Can't sleep after twenty minutes? Get up, dim light, something boring, then try again.", ar: "ما نمت بعد عشرين دقيقة؟ گوم، ضوء خفيف، شي ممل، وبعدين ارجع جرّب." },
    { en: "Phone away before bed. Your last scroll is the first thing keeping you up.", ar: "بعّد الموبايل قبل النوم. آخر تقليبة هي أول شي يسهّرك." },
    { en: "A heavy late dinner costs sleep. Eat earlier and lighter at night.", ar: "العشا الثقيل المتأخر ياكل من نومك. تعشّى أبچر وأخف." },
    { en: "A warm shower an hour before bed helps your body cool down into sleep.", ar: "دوش دافي قبل النوم بساعة يساعد جسمك يبرد وينام." },
    { en: "Write tomorrow's to-do list before bed, so your head doesn't have to hold it.", ar: "اكتب أشغال باچر قبل لا تنام، حتى راسك ما يضل شايلها." },
    { en: "Naps: under half an hour, and before four in the afternoon.", ar: "القيلولة: أقل من نص ساعة، وقبل الساعة أربعة العصر." },
    { en: "Up late? Don't sleep in for hours. Get up near your usual time.", ar: "سهرت؟ لا تنام للظهر. گوم قريب من وقتك العادي." },
    { en: "Dim the lights after ten. Your body reads it as night.", ar: "خفّف الضوه بعد الساعة عشرة. جسمك يفهمها ليل." },
  ],
  groom: [
    { en: "Sunscreen every morning now means even skin in the wedding photos.", ar: "واقي الشمس كل صبح من هسه يعني بشرة مرتبة بصور العرس." },
    { en: "Try your wedding haircut style a month before, so the final cut has no surprises.", ar: "جرّب قصة العرس قبل شهر، حتى القصة الأخيرة ما بيها مفاجآت." },
    { en: "Break in the wedding shoes at home, a little each day.", ar: "عوّد رجلك على حذاء العرس بالبيت، شوية كل يوم." },
    { en: "Water and sleep show on your face faster than any cream.", ar: "الماي والنوم يبينون على وجهك أسرع من أي كريم." },
    { en: "No new skincare products in the last two weeks. Stick with what your skin knows.", ar: "لا تجرّب منتجات بشرة جديدة بآخر أسبوعين. خلّيك على اللي متعودة عليه بشرتك." },
    { en: "Stand tall: shoulders back, chin level. It looks good in every photo.", ar: "اوگف عدل: كتافك لورا وراسك مستقيم. يطلع حلو بكل صورة." },
    { en: "Pick your scent early and wear it a few times, so it feels like you on the day.", ar: "اختار عطرك من وقت وجرّبه كم مرة، حتى يوم العرس يحسسك انت." },
    { en: "Book a teeth cleaning a few weeks before. It shows in every smile.", ar: "احجز تنظيف أسنان قبل كم أسبوع. يبين بكل ضحكة." },
    { en: "Trim the beard every week, so the final shape is easy.", ar: "رتّب اللحية كل أسبوع، حتى الشكل الأخير يصير سهل." },
    { en: "Lip balm in winter. Cracked lips show in close-up photos.", ar: "مرطب شفايف بالشتا. الشفايف المشققة تبين بالصور القريبة." },
    { en: "Leave the final suit fitting close to the day, after most of the weight is off.", ar: "خلّي آخر قياس للبدلة قريب من العرس، بعد ما ينزل أغلب الوزن." },
    { en: "Hands are in a lot of photos: the ring, the handshakes. Keep nails short and clean.", ar: "الإيدين تطلع بهواية صور: المحبس والسلامات. خلّي الأظافر قصيرة ونظيفة." },
  ],
};

/** In Ramadan the day turns around, so food and sleep get tips of their own. */
export const RAMADAN_TIPS: Partial<Record<TipTab, Tip[]>> = {
  fuel: [
    { en: "Break the fast with dates and water, pray or rest, then eat. The pause stops the iftar rush.", ar: "افطر على تمر وماي، صلّي أو ارتاح شوية، وبعدين اكل. هالوقفة تمنع هجمة الفطور." },
    { en: "Make suhoor slow food: eggs, laban, oats or bread with cheese. It carries you to the afternoon.", ar: "خلّي السحور أكل يطوّل: بيض، لبن، شوفان أو خبز ويا جبن. يوصلك للعصر." },
    { en: "Fried sambusa and sweets every night add up fast. Pick one night for them.", ar: "السمبوسة المقلية والحلويات كل ليلة تتجمّع بسرعة. اختار ليلة وحدة إلها." },
    { en: "Spread the water from iftar to suhoor: a glass every hour beats a bottle at once.", ar: "وزّع الماي من الفطور للسحور: كاس كل ساعة أحسن من قنينة مرة وحدة." },
    { en: "Salty food at suhoor means thirst all day. Go easy on pickles and cheese at night.", ar: "الأكل المالح بالسحور يعني عطش طول اليوم. خفّف الطرشي والجبن بالليل." },
  ],
  sleep: [
    { en: "Sleep in two parts if you must, but keep the total near seven hours.", ar: "إذا لازم، نام على مرتين، بس خلّي المجموع قريب من سبع ساعات." },
    { en: "A short nap after work beats a long one. Twenty minutes, then up.", ar: "غفوة قصيرة بعد الدوام أحسن من وحدة طويلة. عشرين دقيقة وگوم." },
    { en: "Tea after taraweeh is lovely, but keep the strong ones for earlier in the night.", ar: "الچاي بعد التراويح حلو، بس خلّي الثقيل لأول الليل." },
  ],
};

/** Today's tip for a tab: steady all day, a new one tomorrow, round the list and back. */
export function tipFor(tab: TipTab, day: Day, ramadan = false): Tip {
  const list = (ramadan && RAMADAN_TIPS[tab]) || TIPS[tab];
  const n = Math.floor(Date.UTC(+day.slice(0, 4), +day.slice(5, 7) - 1, +day.slice(8, 10)) / 86_400_000);
  return list[((n % list.length) + list.length) % list.length];
}
