import type { Day } from "./dates";

export type TipTab = "fuel" | "mind" | "sleep" | "groom";
type Tip = { en: string; ar: string };

/** One small, practical tip a day for each Care tab. Gentle, never extreme. */
export const TIPS: Record<TipTab, Tip[]> = {
  fuel: [
    { en: "Start lunch with salad or soup. You'll eat less of the heavy part without trying.", ar: "ابدأ الغداء بسلطة أو شوربة، فستأكل أقل من الأطباق الثقيلة دون أن تشعر." },
    { en: "Half the plate vegetables, a quarter rice or bread, a quarter meat. Same dishes, lighter day.", ar: "نصف الطبق خضار، وربعه أرز أو خبز، وربعه لحم. الأكل نفسه، ويوم أخف." },
    { en: "Thirsty often feels like hungry. Have a glass of water and wait ten minutes.", ar: "قد يبدو العطش جوعًا. اشرب كوب ماء وانتظر عشر دقائق." },
    { en: "Protein in your first meal, like eggs or laban, keeps the snacks quiet later.", ar: "البروتين في أول وجبة، كالبيض أو اللبن، يُسكت الجوع لاحقًا." },
    { en: "Sweet tea adds up. Try one sugar less this week, then one less again.", ar: "الشاي المحلّى يتراكم. جرّب ملعقة سكر أقل هذا الأسبوع، ثم أقل مرة أخرى." },
    { en: "Eat slowly at family dinners. Put the spoon down between bites and enjoy the talk.", ar: "كُل على مهل في ولائم الأهل. ضع الملعقة بين اللقمات واستمتع بالحديث." },
    { en: "Keep fruit where you can see it, and the sweets where you can't.", ar: "أبقِ الفواكه أمام عينيك، والحلويات في مكان لا تراه." },
    { en: "Grilled beats fried: tikka and kebab over the fryer. Same taste family, far less oil.", ar: "المشوي أفضل من المقلي: التكة والكباب بدل المقليات. الطعم نفسه بزيت أقل بكثير." },
    { en: "Watch the drinks: juice and soda carry sugar you don't feel. Water or laban instead.", ar: "انتبه للمشروبات: العصير والمشروبات الغازية فيها سكر خفي. اختر الماء أو اللبن بدلًا منها." },
    { en: "Eat dinner at the table, not in front of a screen. You'll notice when you're full.", ar: "تناول العشاء على المائدة لا أمام الشاشة، فستشعر بالشبع حين يأتي." },
    { en: "One handful of nuts is a snack. The whole bag is a meal.", ar: "حفنة واحدة من المكسرات وجبة خفيفة، أما الكيس كله فوجبة كاملة." },
    { en: "Plan tomorrow's lunch tonight. Hungry decisions are rarely light ones.", ar: "خطّط لغداء الغد من الليلة. قرارات الجائع نادرًا ما تكون خفيفة." },
  ],
  mind: [
    { en: "Wedding plans feel lighter written down. Empty your head into the journal for two minutes.", ar: "تهون ترتيبات الزفاف حين تُكتب. فرّغ ذهنك في اليوميات دقيقتين." },
    { en: "Breathe out longer than you breathe in. It tells your body it's safe.", ar: "اجعل زفيرك أطول من شهيقك، فهذا يُطمئن جسمك." },
    { en: "Pick one thing today that only you can do, and let the rest wait or go to someone else.", ar: "اختر اليوم أمرًا واحدًا لا يستطيعه غيرك، والباقي يمكن أن ينتظر أو تكلّف به غيرك." },
    { en: "A ten-minute walk outside resets a heavy mood better than scrolling.", ar: "مشي عشر دقائق في الخارج يصفّي المزاج أكثر من تصفّح الهاتف." },
    { en: "Call someone who makes you laugh. Good company is part of getting ready too.", ar: "اتصل بشخص يُضحكك. اللقاءات الجميلة جزء من التحضير أيضًا." },
    { en: "When a worry repeats, ask: can I do something about it today? If not, park it.", ar: "إن عاد القلق نفسه، فاسأل: هل يمكنني فعل شيء حياله اليوم؟ إن لم يكن، فأجّله." },
    { en: "Write one thing you're grateful for about her. Maybe tell her too.", ar: "اكتب شيئًا واحدًا تحبه فيها، وربما تقوله لها أيضًا." },
    { en: "Say no to one thing this week that isn't yours to carry.", ar: "قل «لا» لأمر واحد هذا الأسبوع ليس من مسؤوليتك." },
    { en: "Before sleep, think of three good things from today. Small ones count.", ar: "قبل النوم، تذكّر ثلاثة أمور جميلة حدثت اليوم. الصغيرة منها تُحتسب." },
    { en: "Getting ready is a lot. It's fine to take a day off from thinking about it.", ar: "التحضير كثير. لا بأس أن تأخذ يومًا عطلة من التفكير فيه." },
    { en: "When your head is busy, move your body. Even the stairs help.", ar: "حين ينشغل ذهنك، حرّك جسمك. حتى صعود الدرج يفيد." },
    { en: "Ask for help early. People like being part of your wedding.", ar: "اطلب المساعدة مبكرًا، فالناس يحبون أن يكونوا جزءًا من زفافك." },
  ],
  sleep: [
    { en: "Same wake-up time every day, even Fridays. It's the strongest sleep habit there is.", ar: "موعد الاستيقاظ نفسه كل يوم، حتى يوم الجمعة. هذه أقوى عادة للنوم." },
    { en: "Morning light in the first hour helps you fall asleep that night.", ar: "ضوء الصباح في الساعة الأولى يساعدك على النوم ليلًا." },
    { en: "Keep the bedroom cool and dark. A little cold sleeps better than warm.", ar: "اجعل الغرفة باردة ومظلمة، فالبرودة الخفيفة أفضل للنوم من الحر." },
    { en: "No caffeine after the afternoon. It stays in you longer than you'd think.", ar: "لا كافيين بعد العصر، فهو يبقى في جسمك أطول مما تتوقع." },
    { en: "Can't sleep after twenty minutes? Get up, dim light, something boring, then try again.", ar: "لم تنم بعد عشرين دقيقة؟ قم، وأبقِ الضوء خافتًا، وافعل شيئًا مملًا، ثم عد وحاول." },
    { en: "Phone away before bed. Your last scroll is the first thing keeping you up.", ar: "أبعد الهاتف قبل النوم. آخر تصفّح هو أول ما يُسهرك." },
    { en: "A heavy late dinner costs sleep. Eat earlier and lighter at night.", ar: "العشاء الثقيل المتأخر يأخذ من نومك. تناول عشاءً أبكر وأخف." },
    { en: "A warm shower an hour before bed helps your body cool down into sleep.", ar: "حمّام دافئ قبل النوم بساعة يساعد جسمك على التبرّد والنوم." },
    { en: "Write tomorrow's to-do list before bed, so your head doesn't have to hold it.", ar: "اكتب مهام الغد قبل النوم، كي لا يبقى ذهنك حاملًا لها." },
    { en: "Naps: under half an hour, and before four in the afternoon.", ar: "القيلولة: أقل من نصف ساعة، وقبل الرابعة عصرًا." },
    { en: "Up late? Don't sleep in for hours. Get up near your usual time.", ar: "سهرت؟ لا تنم حتى الظهر. استيقظ قريبًا من موعدك المعتاد." },
    { en: "Dim the lights after ten. Your body reads it as night.", ar: "خفّف الإضاءة بعد العاشرة، فيفهم جسمك أنه الليل." },
  ],
  groom: [
    { en: "Sunscreen every morning now means even skin in the wedding photos.", ar: "واقي الشمس كل صباح من الآن يعني بشرة نضرة في صور الزفاف." },
    { en: "Try your wedding haircut style a month before, so the final cut has no surprises.", ar: "جرّب قصّة الزفاف قبل شهر، كي لا تحمل القصّة الأخيرة أي مفاجأة." },
    { en: "Break in the wedding shoes at home, a little each day.", ar: "عوّد قدميك على حذاء الزفاف في البيت، قليلًا كل يوم." },
    { en: "Water and sleep show on your face faster than any cream.", ar: "الماء والنوم يظهران على وجهك أسرع من أي كريم." },
    { en: "No new skincare products in the last two weeks. Stick with what your skin knows.", ar: "لا تجرّب منتجات بشرة جديدة في آخر أسبوعين. التزم بما اعتادت عليه بشرتك." },
    { en: "Stand tall: shoulders back, chin level. It looks good in every photo.", ar: "قف مستقيمًا: الكتفان للخلف والرأس مستقيم، فتبدو جميلًا في كل صورة." },
    { en: "Pick your scent early and wear it a few times, so it feels like you on the day.", ar: "اختر عطرك مبكرًا وجرّبه عدة مرات، كي يشعرك يوم الزفاف بأنك أنت." },
    { en: "Book a teeth cleaning a few weeks before. It shows in every smile.", ar: "احجز موعد تنظيف الأسنان قبل بضعة أسابيع، فهو يظهر في كل ابتسامة." },
    { en: "Trim the beard every week, so the final shape is easy.", ar: "هذّب لحيتك كل أسبوع، ليصبح الشكل الأخير سهلًا." },
    { en: "Lip balm in winter. Cracked lips show in close-up photos.", ar: "مرطّب الشفاه في الشتاء، فالشفاه المتشققة تظهر في الصور القريبة." },
    { en: "Leave the final suit fitting close to the day, after most of the weight is off.", ar: "اجعل آخر قياس للبدلة قريبًا من الزفاف، بعد أن ينزل معظم الوزن." },
    { en: "Hands are in a lot of photos: the ring, the handshakes. Keep nails short and clean.", ar: "تظهر اليدان في صور كثيرة: الخاتم والمصافحات. أبقِ الأظافر قصيرة ونظيفة." },
  ],
};

/** In Ramadan the day turns around, so food and sleep get tips of their own. */
export const RAMADAN_TIPS: Partial<Record<TipTab, Tip[]>> = {
  fuel: [
    { en: "Break the fast with dates and water, pray or rest, then eat. The pause stops the iftar rush.", ar: "أفطر على تمر وماء، ثم صلِّ أو استرح قليلًا، ثم كُل. هذه الوقفة تمنع الإفراط عند الإفطار." },
    { en: "Make suhoor slow food: eggs, laban, oats or bread with cheese. It carries you to the afternoon.", ar: "اجعل السحور طعامًا يدوم: بيض أو لبن أو شوفان أو خبز مع جبن، فيكفيك حتى العصر." },
    { en: "Fried sambusa and sweets every night add up fast. Pick one night for them.", ar: "السمبوسة المقلية والحلويات كل ليلة تتراكم بسرعة. خصّص لها ليلة واحدة." },
    { en: "Spread the water from iftar to suhoor: a glass every hour beats a bottle at once.", ar: "وزّع الماء من الإفطار إلى السحور: كوب كل ساعة أفضل من زجاجة دفعة واحدة." },
    { en: "Salty food at suhoor means thirst all day. Go easy on pickles and cheese at night.", ar: "الطعام المالح في السحور يعني عطشًا طوال اليوم. خفّف المخللات والجبن ليلًا." },
  ],
  sleep: [
    { en: "Sleep in two parts if you must, but keep the total near seven hours.", ar: "إن لزم الأمر، نم على فترتين، لكن اجعل المجموع قريبًا من سبع ساعات." },
    { en: "A short nap after work beats a long one. Twenty minutes, then up.", ar: "قيلولة قصيرة بعد الدوام أفضل من طويلة. عشرون دقيقة ثم استيقظ." },
    { en: "Tea after taraweeh is lovely, but keep the strong ones for earlier in the night.", ar: "الشاي بعد التراويح جميل، لكن اجعل الطعام الثقيل في أول الليل." },
  ],
};

/** Today's tip for a tab: steady all day, a new one tomorrow, round the list and back. */
export function tipFor(tab: TipTab, day: Day, ramadan = false): Tip {
  const list = (ramadan && RAMADAN_TIPS[tab]) || TIPS[tab];
  const n = Math.floor(Date.UTC(+day.slice(0, 4), +day.slice(5, 7) - 1, +day.slice(8, 10)) / 86_400_000);
  return list[((n % list.length) + list.length) % list.length];
}
