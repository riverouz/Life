import { shuffled } from "./games/types";
import { ASKS } from "./know";
import type { Lang } from "./types";

/** The questions of "Who knows who". Loaded with the game. An answer goes out by its number, so the order here never changes. */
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

/** The second heap, for when the first has been round. The two never mix, so a round once played always reads the same. */
export const MORE: readonly Ask[] = [
  ask("The side of the bed", "جهة النوم", ["The right", "اليمنى"], ["The left", "اليسرى"], ["The middle", "الوسط"], ["All of it", "السرير كله"]),
  ask("The tea", "الشاي", ["No sugar", "بلا سكر"], ["One spoon", "ملعقة واحدة"], ["Three spoons", "ثلاث ملاعق"], ["Sugar with some tea", "سكر مع قليل من الشاي"]),
  ask("The alarm clock", "المنبه", ["Up at the first ring", "النهوض مع أول رنة"], ["Five more minutes", "خمس دقائق أخرى"], ["Seven alarms", "سبعة منبهات"], ["What alarm?", "أي منبه؟"]),
  ask("A guest without warning", "ضيف بلا موعد", ["What a joy", "فرحة كبيرة"], ["Tidies in a panic", "ترتيب سريع"], ["Not at home", "لا أحد في البيت"], ["Straight to the kettle", "الشاي فورًا"]),
  ask("The best smell", "أجمل رائحة", ["Fresh bread", "الخبز الحار"], ["Coffee", "القهوة"], ["Rain on dust", "المطر على التراب"], ["A clean house", "البيت النظيف"]),
  ask("On a long flight", "في رحلة طويلة", ["Sleeps", "النوم"], ["Films, one after another", "فيلم بعد فيلم"], ["Looks out of the window", "النظر من النافذة"], ["Asks when we land", "السؤال عن موعد الوصول"]),
  ask("The last chip on the plate", "آخر قطعة بطاطس", ["Takes it", "أخذها فورًا"], ["Offers it", "تقديمها للآخر"], ["Shares it in two", "تقاسمها"], ["Pretends not to see it", "التظاهر بعدم رؤيتها"]),
  ask("The phone at 1%", "الهاتف عند 1%", ["Total panic", "ذعر كامل"], ["Finally some peace", "راحة أخيرًا"], ["Always charged", "لا يحدث أبدًا"], ["Borrows another phone", "استعارة هاتف آخر"]),
  ask("The best room at home", "أفضل غرفة في البيت", ["The kitchen", "المطبخ"], ["The bedroom", "غرفة النوم"], ["The living room", "غرفة الجلوس"], ["The balcony", "الشرفة"]),
  ask("With a map", "مع الخريطة", ["Reads it well", "قراءتها بمهارة"], ["Turns it round and round", "تدويرها مرارًا"], ["Follows the voice", "اتباع الصوت"], ["Follows the others", "اتباع الآخرين"]),
  ask("The best hour of the day", "أجمل ساعة في اليوم", ["Sunrise", "الشروق"], ["Noon", "الظهيرة"], ["Sunset", "الغروب"], ["Midnight", "منتصف الليل"]),
  ask("A secret", "السر", ["Safe for ever", "في أمان دائمًا"], ["Told to one person", "لشخص واحد فقط"], ["Written on the face", "ظاهر على الوجه"], ["Forgotten by evening", "يُنسى قبل المساء"]),
  ask("The game to win", "لعبة الفوز", ["Cards", "الورق"], ["Football", "كرة القدم"], ["Dominoes", "الدومينو"], ["Tug of war in here", "شدّ الحبل هنا"]),
  ask("When it's quiet", "عندما يسود الهدوء", ["Lovely", "أمر جميل"], ["Says something, anything", "قول أي شيء"], ["Music on", "تشغيل الموسيقى"], ["Something is wrong", "هناك خطب ما"]),
  ask("The egg", "البيض", ["Fried", "مقلي"], ["Boiled", "مسلوق"], ["Omelette", "عجة"], ["With tomatoes", "مع الطماطم"]),
  ask("The favourite shop", "المتجر المفضل", ["Clothes", "الملابس"], ["Electronics", "الإلكترونيات"], ["Things for the house", "أغراض البيت"], ["Sweets", "الحلويات"]),
  ask("The picture on the wall", "الصورة على الجدار", ["The wedding", "الزفاف"], ["A landscape", "منظر طبيعي"], ["The family", "العائلة"], ["A bare wall", "جدار بلا صور"]),
  ask("Losing a game", "عند الخسارة", ["One more!", "جولة أخرى!"], ["It was luck", "كان حظًا"], ["Congratulations", "تهنئة الفائز"], ["Never heard of losing", "لا توجد خسارة"]),
  ask("The night before a trip", "ليلة السفر", ["Packed for days", "حقيبة جاهزة منذ أيام"], ["Packs at midnight", "ترتيب الحقيبة ليلًا"], ["Too excited to sleep", "حماس يمنع النوم"], ["Sleeps like a stone", "نوم عميق"]),
  ask("The chore nobody wants", "أثقل عمل في البيت", ["Ironing", "الكي"], ["Dishes", "الصحون"], ["Windows", "النوافذ"], ["The rubbish", "النفايات"]),
  ask("A photo of the food", "تصوير الطعام", ["Always, first", "دائمًا قبل الأكل"], ["If it's pretty", "إن كان جميلًا"], ["Too late, eaten", "بعد فوات الأوان"], ["Never", "أبدًا"]),
  ask("The dream job as a child", "مهنة الطفولة", ["Doctor", "الطب"], ["Pilot", "الطيران"], ["Teacher", "التعليم"], ["Footballer", "كرة القدم"]),
  ask("The answer to \"what's wrong?\"", "جواب «ما الأمر؟»", ["Nothing", "لا شيء"], ["Everything, at length", "شرح طويل"], ["I'm hungry", "الجوع"], ["A long look", "نظرة طويلة"]),
  ask("The soup", "الحساء", ["Lentil", "العدس"], ["Chicken", "الدجاج"], ["Vegetable", "الخضار"], ["No soup", "بلا حساء"]),
  ask("The best surprise", "أجمل مفاجأة", ["Breakfast in bed", "الفطور في السرير"], ["A visit", "زيارة"], ["A little note", "ورقة صغيرة"], ["No surprises, please", "بلا مفاجآت"]),
  ask("The clothes on the chair", "الملابس على الكرسي", ["Never", "لا وجود لها"], ["One shirt", "قميص واحد"], ["A small mountain", "جبل صغير"], ["Which chair?", "أي كرسي؟"]),
  ask("Before an exam", "قبل الامتحان", ["Ready weeks ago", "استعداد مبكر"], ["The last night", "الليلة الأخيرة"], ["Prayers and tea", "الدعاء والشاي"], ["What exam?", "أي امتحان؟"]),
  ask("The best company at breakfast", "أفضل رفيق للفطور", ["A talk", "الحديث"], ["The news", "الأخبار"], ["Silence", "الصمت"], ["A cartoon", "الرسوم المتحركة"]),
  ask("The hour of coming home", "العودة من السهرة", ["Early", "مبكرًا"], ["On time", "في الموعد"], ["When everyone has left", "بعد مغادرة الجميع"], ["Never went out", "لا خروج أصلًا"]),
  ask("The song at the wedding", "أغنية الزفاف", ["A slow one", "هادئة"], ["One to dance to", "راقصة"], ["An old one", "قديمة"], ["All of them, loud", "كلها بصوت عالٍ"]),
  ask("The gift that went wrong", "الهدية غير المناسبة", ["Says thank you, hides it", "شكر ثم إخفاؤها"], ["Wears it anyway", "استعمالها رغم ذلك"], ["Changes it", "استبدالها"], ["Gives it to someone else", "إهداؤها لغيري"]),
  ask("The fruit", "الفاكهة", ["Watermelon", "البطيخ"], ["Mango", "المانجو"], ["Dates", "التمر"], ["Oranges", "البرتقال"]),
  ask("Cold or hot", "البرد أم الحر", ["Cold, with a blanket", "البرد مع بطانية"], ["Heat, with a fan", "الحر مع مروحة"], ["Neither, ever", "لا هذا ولا ذاك"], ["Both, happily", "كلاهما"]),
  ask("The dance", "الرقص", ["With both feet", "بكل حماس"], ["With one finger", "بإصبع واحد"], ["Only at home", "في البيت فقط"], ["Holding a plate", "مع طبق في اليد"]),
  ask("The neighbours are loud", "ضجيج الجيران", ["Knocks on the door", "طرق الباب"], ["Louder music", "موسيقى أعلى"], ["Earplugs", "سدادات الأذن"], ["Joins them", "الانضمام إليهم"]),
  ask("The handwriting", "خط اليد", ["Beautiful", "جميل"], ["For doctors only", "خط أطباء"], ["All leaning over", "مائل دائمًا"], ["Who writes by hand?", "لا كتابة باليد"]),
  ask("Crying at films", "البكاء في الأفلام", ["Always", "دائمًا"], ["Only for animals", "من أجل الحيوانات فقط"], ["Something in the eye", "غبار في العين"], ["Never", "أبدًا"]),
  ask("The first bite of a new dish", "أول لقمة من طبق جديد", ["Smells it first", "شمّه أولًا"], ["A big one", "لقمة كبيرة"], ["Asks what's in it", "السؤال عن المكونات"], ["Adds salt first", "إضافة الملح أولًا"]),
  ask("A lost key", "المفتاح الضائع", ["In the other pocket", "في الجيب الآخر"], ["In the door", "في الباب"], ["In the fridge", "في الثلاجة"], ["Someone moved it", "نقله أحد ما"]),
  ask("The queue", "الطابور", ["Waits politely", "انتظار هادئ"], ["Counts the people", "عدّ الواقفين"], ["Makes a friend", "تكوين صداقة"], ["Comes back tomorrow", "العودة غدًا"]),
  ask("The perfect weekend", "العطلة المثالية", ["Out of the city", "خارج المدينة"], ["With the family", "مع العائلة"], ["On the sofa", "على الأريكة"], ["All of it asleep", "النوم طوال الوقت"]),
  ask("Sweet or salty", "حلو أم مالح", ["Sweet", "حلو"], ["Salty", "مالح"], ["One, then the other", "هذا ثم ذاك"], ["Both in one bite", "معًا في لقمة"]),
  ask("The dream car", "سيارة الأحلام", ["Fast", "سريعة"], ["Big enough for everyone", "تتسع للجميع"], ["An old classic", "كلاسيكية قديمة"], ["One that drives itself", "تقود نفسها"]),
  ask("A message at 3 am", "رسالة في الثالثة فجرًا", ["Answers at once", "الرد فورًا"], ["Reads it, sleeps", "قراءتها ثم النوم"], ["Sees it at noon", "رؤيتها ظهرًا"], ["Was the one who sent it", "إرسالها أصلًا"]),
  ask("The thing to learn next", "المهارة القادمة", ["A language", "لغة جديدة"], ["Cooking", "الطبخ"], ["An instrument", "آلة موسيقية"], ["To say no", "قول «لا»"]),
  ask("The best seat at the cinema", "أفضل مقعد في السينما", ["Right in the middle", "في الوسط تمامًا"], ["At the back", "في الخلف"], ["By the exit", "قرب المخرج"], ["At home", "في البيت"]),
  ask("The pillow", "الوسادة", ["One", "واحدة"], ["Two", "اثنتان"], ["Four", "أربع"], ["The other one's", "وسادة الآخر"]),
  ask("The plan for old age", "خطة الشيخوخة", ["A garden and chickens", "حديقة ودجاج"], ["Travelling, still", "السفر دائمًا"], ["Spoiling grandchildren", "تدليل الأحفاد"], ["Winning at this game", "الفوز في هذه اللعبة"]),
];

/** The same six on both phones, and none again until both heaps have been round. */
export function asksFor(couple: string, n: number): Ask[] {
  let seed = 11;
  for (const ch of couple) seed = (Math.imul(seed, 31) + ch.charCodeAt(0)) | 0;
  const rounds = BANK.length / ASKS, turn = Math.floor(n / rounds), heap = turn % 2 ? MORE : BANK;
  const deck = shuffled(heap, seed + (turn >> 1)), a = (n % rounds) * ASKS;
  return deck.slice(a, a + ASKS);
}
export const askText = (q: Ask, lang: Lang): string => q[lang];
export const answerText = (q: Ask, i: number, lang: Lang): string => q.is[i]?.[lang === "ar" ? 1 : 0] ?? "";

