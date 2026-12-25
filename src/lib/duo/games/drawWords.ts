import { shuffled, type Setup } from "./types";

/**
 * Things to draw, English and Arabic side by side, in three heaps: quick ones, ones that take a little thought, and
 * ones that make a fool of whoever draws. Loaded with the pencil, never with the rest of Life.
 * A word goes to the server as "english|arabic", with other names for the same thing behind them where there are any.
 */
export type DrawWord = readonly [en: string, ar: string, ...also: string[]];
const EASY: readonly DrawWord[] = [
  ["palm tree", "نخلة", "palm"], ["ring", "خاتم"], ["cat", "قطة", "هرة"], ["fish", "سمكة", "سمك"], ["moon", "قمر", "هلال"], ["umbrella", "مظلة", "شمسية"], ["key", "مفتاح"], ["glasses", "نظارة", "نظارات"],
  ["ice cream", "مثلجات", "آيس كريم", "بوظة"], ["boat", "قارب", "زورق", "سفينة"], ["rose", "وردة", "flower", "زهرة"], ["pizza", "بيتزا"], ["watermelon", "بطيخ", "رقي"], ["ladder", "سلّم", "درج"], ["shoe", "حذاء"], ["candle", "شمعة"],
  ["hat", "قبعة"], ["crown", "تاج"], ["tent", "خيمة"], ["clock", "ساعة", "watch"], ["mountain", "جبل"], ["door", "باب"], ["scissors", "مقص"], ["envelope", "ظرف", "letter", "رسالة"], ["balloon", "بالون"], ["egg", "بيضة", "بيض"],
  ["sun", "شمس"], ["star", "نجمة", "نجم"], ["tree", "شجرة"], ["house", "بيت", "home", "منزل"], ["car", "سيارة"], ["ball", "كرة"], ["apple", "تفاحة", "تفاح"], ["banana", "موزة", "موز"], ["carrot", "جزرة", "جزر"], ["book", "كتاب"],
  ["chair", "كرسي"], ["table", "طاولة", "منضدة"], ["bed", "سرير"], ["cup", "كوب", "glass", "قدح"], ["spoon", "ملعقة"], ["hand", "يد", "كف"], ["eye", "عين"], ["ear", "أذن"], ["nose", "أنف"], ["heart", "قلب"], ["cloud", "غيمة", "سحابة"], ["snake", "أفعى", "ثعبان", "حية"],
  ["bird", "طائر", "عصفور"], ["duck", "بطة"], ["rabbit", "أرنب"], ["mouse", "فأر", "فأرة"], ["lamp", "مصباح", "light"], ["phone", "هاتف", "mobile"], ["television", "تلفاز", "tv", "تلفزيون"], ["pencil", "قلم", "pen"], ["bag", "حقيبة"], ["bottle", "زجاجة", "قنينة"], ["cake", "كعكة", "كيك"], ["bread", "خبز"],
];
const THINK: readonly DrawWord[] = [
  ["wedding cake", "كعكة الزفاف", "كعكة العرس"], ["teapot", "إبريق", "إبريق شاي", "قوري"], ["bicycle", "دراجة", "bike", "دراجة هوائية"], ["camel", "جمل"], ["airplane", "طائرة", "plane"], ["guitar", "غيتار", "جيتار"], ["kite", "طائرة ورقية"], ["bridge", "جسر"], ["pillow", "وسادة", "مخدة"], ["snail", "حلزون"],
  ["elephant", "فيل"], ["butterfly", "فراشة"], ["rain", "مطر"], ["snowman", "رجل ثلج"], ["spider", "عنكبوت"], ["octopus", "أخطبوط"], ["mirror", "مرآة"], ["honey", "عسل"], ["frog", "ضفدع"], ["pomegranate", "رمان", "رمانة"], ["volcano", "بركان"], ["rocket", "صاروخ"], ["donkey", "حمار"], ["sofa", "أريكة", "couch", "كنبة"],
  ["bee", "نحلة", "نحل"], ["lighthouse", "منارة"], ["sheep", "خروف", "غنم"], ["train", "قطار"], ["robot", "روبوت", "رجل آلي"], ["island", "جزيرة"], ["turtle", "سلحفاة"], ["swing", "أرجوحة", "مرجوحة"], ["sword", "سيف"], ["carpet", "سجادة", "rug"],
  ["wedding dress", "فستان الزفاف", "dress", "فستان"], ["suit", "بدلة"], ["chicken", "دجاجة", "دجاج"], ["kebab", "كباب"], ["tea", "شاي"], ["coffee", "قهوة"], ["giraffe", "زرافة"], ["lion", "أسد"], ["penguin", "بطريق"], ["owl", "بومة"], ["bat", "خفاش"], ["crab", "سرطان", "سلطعون"], ["whale", "حوت"], ["shark", "قرش", "سمكة قرش"],
  ["suitcase", "حقيبة سفر", "حقيبة"], ["camera", "كاميرا"], ["drum", "طبل", "طبلة"], ["microphone", "ميكروفون", "mic"], ["helicopter", "مروحية", "هليكوبتر"], ["bus", "حافلة", "باص"], ["parachute", "مظلة هبوط", "مظلة"], ["rainbow", "قوس قزح"], ["lightning", "برق"], ["desert", "صحراء"], ["river", "نهر"], ["waterfall", "شلال"],
  ["castle", "قلعة", "قصر"], ["mosque", "مسجد", "جامع"], ["fridge", "ثلاجة", "refrigerator"], ["washing machine", "غسالة"], ["fan", "مروحة"], ["broom", "مكنسة"], ["toothbrush", "فرشاة أسنان", "فرشاة"], ["comb", "مشط"], ["sock", "جورب", "جوارب"], ["shirt", "قميص"],
];
const WILD: readonly DrawWord[] = [
  ["snoring", "شخير"], ["sneeze", "عطسة", "عطاس"], ["ghost", "شبح"], ["dentist", "طبيب أسنان", "طبيب"], ["alarm clock", "منبه", "alarm"], ["traffic jam", "ازدحام", "زحام", "traffic"], ["moustache", "شارب", "شوارب"], ["mosquito", "بعوضة", "بعوض"], ["hiccup", "حازوقة", "فواق"], ["yawn", "تثاؤب"],
  ["dream", "حلم"], ["nightmare", "كابوس"], ["grandmother", "جدة"], ["baby", "رضيع", "طفل"], ["twins", "توأم", "توأمان"], ["dance", "رقص", "رقصة", "dancing"], ["honeymoon", "شهر العسل"], ["bride", "عروس"], ["groom", "عريس"], ["wedding", "زفاف", "عرس"],
  ["thief", "لص", "سارق", "حرامي"], ["doctor", "طبيب"], ["cook", "طباخ", "طاه", "chef"], ["barber", "حلاق"], ["astronaut", "رائد فضاء"], ["pirate", "قرصان"], ["king", "ملك"], ["queen", "ملكة"], ["mermaid", "حورية البحر", "حورية"], ["dinosaur", "ديناصور"], ["dragon", "تنين"], ["monkey", "قرد"], ["kangaroo", "كنغر", "كنغارو"],
  ["fishing", "صيد", "صيد السمك"], ["swimming", "سباحة"], ["football", "كرة القدم", "soccer"], ["goalkeeper", "حارس مرمى", "goalie"], ["gym", "نادي رياضي", "نادي"], ["race", "سباق"], ["treasure", "كنز"], ["map", "خريطة"], ["earthquake", "زلزال"], ["storm", "عاصفة"], ["wind", "ريح", "رياح"], ["summer", "صيف"], ["winter", "شتاء"],
  ["secret", "سر"], ["silence", "صمت"], ["noise", "ضجيج", "ضوضاء"], ["hunger", "جوع", "hungry", "جائع"], ["late", "متأخر", "تأخير"], ["surprise", "مفاجأة"], ["neighbour", "جار", "neighbor", "جيران"], ["selfie", "صورة ذاتية", "سيلفي"], ["burnt rice", "رز محروق"], ["leftovers", "بقايا طعام", "بقايا"], ["blackout", "انقطاع الكهرباء"], ["birthday", "عيد ميلاد"], ["picnic", "نزهة"],
];
export const HEAPS = [EASY, THINK, WILD] as const;

/** One word from each heap. What the two already drew stays out as long as there is anything else. */
export function wordChoices(setup: Setup, round: number, drawn: ReadonlySet<string> = new Set()): DrawWord[] {
  return HEAPS.map((heap, h) => {
    const deck = shuffled(heap, setup.seed + h * 7919), fresh = deck.filter((x) => !drawn.has(x[0]));
    const from = fresh.length > round ? fresh : deck;
    return from[round % from.length];
  });
}
/** What the server keeps and compares a guess with. It has room for sixty letters. */
export function sealed(x: DrawWord): string {
  let out = `${x[0]}|${x[1]}`;
  for (const more of x.slice(2)) if (out.length + more.length < 60) out += `|${more}`;
  return out;
}
