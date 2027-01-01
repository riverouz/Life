import { later, meOf, peekDuo } from "./store";
import type { Lang, Thing, ThingList } from "./types";

/** The lists the two share beside the wedding one: what the home still needs, the suitcase, what is booked, and the plan of the wedding day. */
export type ThingPatch = { title?: string; clock?: string | null; note?: string | null; kind?: string | null; who?: "0" | "1" | "both" | null; day?: string | null; done?: boolean; gone?: boolean };
export function putThing(t: Pick<Thing, "id" | "list" | "title">, p: ThingPatch): Promise<void> {
  const s = peekDuo(), seat = meOf(s)?.seat ?? 0, now = new Date().toISOString();
  const was: Thing = s.things.find((x) => x.id === t.id) ?? { id: t.id, list: t.list, title: t.title, note: null, kind: null, who: null, day: null, clock: null, done_at: null, done_by: null, at: now };
  const { done, gone, ...set } = p;
  const row: Thing = { ...was, ...set, ...(done === undefined ? null : done ? { done_at: was.done_at ?? now, done_by: was.done_by ?? seat } : { done_at: null, done_by: null }), at: now };
  // A list that never was on the server needs its title along with the first change.
  return later("thing_put", { p_id: t.id, p_list: t.list, p: { title: row.title, ...p } }, ["things"], ({ things }) => ({ things: gone ? things.filter((x) => x.id !== t.id) : things.some((x) => x.id === t.id) ? things.map((x) => (x.id === t.id ? row : x)) : [...things, row] }));
}
export const newThing = (list: ThingList, title: string, p: ThingPatch = {}, id = `t-${crypto.randomUUID()}`): Promise<void> => putThing({ id, list, title }, { title, ...p });

/** In both languages, and for a step of the day when it usually is. */
type Say = readonly [en: string, ar: string, clock?: string];
type Kind = { id: string; art: string; name: Say; ideas: readonly Say[] };
/** The parts of each list, with things most couples end up needing. */
export const KINDS: Record<ThingList, readonly Kind[]> = {
  home: [
    { id: "kitchen", art: "🍳", name: ["Kitchen", "المطبخ"], ideas: [["Fridge", "ثلاجة"], ["Cooker", "طباخ"], ["Kettle", "غلاية"], ["Tea glasses", "استكانات شاي"], ["Plates", "صحون"], ["Pots and pans", "قدور ومقالٍ"], ["Knives", "سكاكين"], ["Rice cooker", "طباخة رز"], ["Microwave", "مايكرويف"], ["Coffee maker", "ماكينة قهوة"]] },
    { id: "bedroom", art: "🛏️", name: ["Bedroom", "غرفة النوم"], ideas: [["Bed", "سرير"], ["Mattress", "فراش"], ["Wardrobe", "خزانة ملابس"], ["Pillows", "وسائد"], ["Sheets", "شراشف"], ["Curtains", "ستائر"], ["Bedside lamps", "مصابيح السرير"], ["Mirror", "مرآة"]] },
    { id: "living", art: "🛋️", name: ["Living room", "غرفة الجلوس"], ideas: [["Sofa", "أريكة"], ["TV", "تلفاز"], ["Rug", "سجادة"], ["Coffee table", "طاولة وسط"], ["Dining table", "طاولة طعام"], ["Our wedding photo", "صورة زفافنا"], ["Plants", "نباتات"]] },
    { id: "bath", art: "🧼", name: ["Bath and laundry", "الحمّام والغسيل"], ideas: [["Washing machine", "غسالة"], ["Towels", "مناشف"], ["Iron", "مكواة"], ["Laundry basket", "سلة غسيل"], ["Hair dryer", "مجفف شعر"], ["Shower mat", "سجادة حمّام"]] },
    { id: "other", art: "🧰", name: ["Everything else", "أشياء أخرى"], ideas: [["Vacuum cleaner", "مكنسة كهربائية"], ["Internet", "إنترنت"], ["Tools", "عدّة"], ["First-aid kit", "حقيبة إسعافات"], ["Spare keys", "نسخة من المفاتيح"], ["Air conditioner", "مكيّف"]] },
  ],
  pack: [
    { id: "papers", art: "🛂", name: ["Papers", "الأوراق"], ideas: [["Passports", "جوازات السفر"], ["Visas", "التأشيرات"], ["Tickets", "التذاكر"], ["Marriage certificate", "عقد الزواج"], ["Travel insurance", "تأمين السفر"], ["Cash and cards", "النقود والبطاقات"]] },
    { id: "clothes", art: "👕", name: ["Clothes", "الملابس"], ideas: [["One smart outfit", "طقم رسمي"], ["Pyjamas", "بيجاما"], ["Comfortable shoes", "حذاء مريح"], ["Swimwear", "ملابس سباحة"], ["Jacket", "سترة"], ["Underwear and socks", "ملابس داخلية وجوارب"], ["Sunglasses", "نظارة شمسية"]] },
    { id: "care", art: "🧴", name: ["Wash bag", "العناية"], ideas: [["Toothbrushes", "فرش الأسنان"], ["Sunscreen", "واقي شمس"], ["Perfume", "عطر"], ["Medicine", "الأدوية"], ["Shaving kit", "عدّة الحلاقة"], ["Make-up", "مكياج"]] },
    { id: "tech", art: "🔌", name: ["Gadgets", "الأجهزة"], ideas: [["Chargers", "الشواحن"], ["Power bank", "باور بانك"], ["Plug adapter", "محوّل كهرباء"], ["Headphones", "سماعات"], ["Camera", "كاميرا"]] },
    { id: "other", art: "🎒", name: ["Everything else", "أشياء أخرى"], ideas: [["Snacks for the road", "وجبات خفيفة للطريق"], ["Water bottle", "قنينة ماء"], ["Neck pillow", "وسادة رقبة"], ["A deck of cards", "ورق لعب"]] },
  ],
  trip: [
    { id: "way", art: "✈️", name: ["Getting there", "الوصول"], ideas: [["Flight out", "رحلة الذهاب"], ["Flight home", "رحلة العودة"], ["Airport ride", "سيارة المطار"]] },
    { id: "stay", art: "🏨", name: ["Where you sleep", "الإقامة"], ideas: [["Hotel", "الفندق"], ["Late check-out", "تأخير الخروج"]] },
    { id: "do", art: "🎟️", name: ["Things to do", "الأنشطة"], ideas: [["Dinner with a view", "عشاء بإطلالة"], ["Boat trip", "رحلة بالقارب"], ["Spa day", "يوم سبا"], ["Old town walk", "جولة في المدينة القديمة"], ["Couple photos", "جلسة تصوير"]] },
  ],
  day: [
    { id: "ready", art: "🪞", name: ["Getting ready", "الاستعداد"], ideas: [["Breakfast", "الفطور", "08:30"], ["Barber", "الحلاق", "11:00"], ["Hair and make-up", "الشعر والمكياج", "11:00"], ["Lunch, really", "الغداء، ضروري", "13:00"], ["A nap", "قيلولة", "14:00"], ["Get dressed", "ارتداء الملابس", "15:30"]] },
    { id: "photos", art: "📸", name: ["Photos", "التصوير"], ideas: [["First look", "اللقاء الأول", "16:00"], ["Photos of the two", "صور العروسين", "16:30"], ["Family photos", "صور العائلة", "17:30"]] },
    { id: "rings", art: "💍", name: ["The ceremony", "المراسم"], ideas: [["Guests arrive", "وصول الضيوف", "18:00"], ["Zaffa", "الزفّة", "19:00"], ["The rings", "تبادل الخواتم", "19:30"], ["The signing", "عقد القران", "12:00"]] },
    { id: "party", art: "🎉", name: ["The party", "الحفلة"], ideas: [["First dance", "الرقصة الأولى", "20:00"], ["Dinner", "العشاء", "21:00"], ["The cake", "الكعكة", "22:30"], ["Last song", "آخر أغنية", "23:30"], ["Home", "العودة إلى البيت", "00:30"]] },
  ],
  dates: [],
  jar: [],
  stakes: [],
};
export const kindOf = (list: ThingList, id: string | null): Kind => KINDS[list].find((k) => k.id === id) ?? KINDS[list][KINDS[list].length - 1];
export const sayIt = (x: Say, lang: Lang): string => x[lang === "ar" ? 1 : 0];

/** Both languages of an idea are the same thing, so it isn't offered twice. */
export function ideasLeft(kind: Kind, have: readonly Thing[]): readonly Say[] {
  const on = new Set(have.map((t) => t.title.trim().toLowerCase()));
  return kind.ideas.filter((x) => !on.has(x[0].trim().toLowerCase()) && !on.has(x[1].trim().toLowerCase()));
}
export const thingsOf = (all: readonly Thing[], list: ThingList): Thing[] => all.filter((t) => t.list === list);
