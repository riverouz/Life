import type { MealSlot } from "./db";
import type { Lang } from "./i18n";
import { cleanName, mealPicks, type MealPick, type NamedMeal } from "./meals";

/** What's on an Iraqi table at each meal, the most usual first. They fill the row of names until there are enough of one's own. */
export const SNACK_DISHES: readonly (readonly [en: string, ar: string])[] = [
  ["Fruit", "فواكه"], ["Dates", "تمر"], ["Nuts", "مكسرات"], ["Yogurt", "لبن"], ["Cheese", "جبن"], ["Tea & biscuit", "شاي وبسكت"], ["Hummus", "حمص"], ["Dark chocolate", "كاكاو داكن"],
];
export const DISH_NAMES: Record<MealSlot, readonly (readonly [en: string, ar: string])[]> = {
  breakfast: [["Eggs with tomato", "بيض وطماطة"], ["Kahi and geymar", "كاهي وقيمر"], ["Makhlama", "مخلمة"], ["Bagilla bil dihin", "باقلاء بالدهن"], ["Cheese and samoon", "جبن وصمون"], ["Lentil soup", "شوربة عدس"], ["Falafel", "فلافل"], ["Bamya", "بامية"]],
  lunch: [["Rice and stew", "تمن ومرق"], ["Dolma", "دولمة"], ["Biryani", "برياني"], ["Tashreeb", "تشريب"], ["Quzi", "قوزي"], ["Bamya", "بامية"], ["Kubba", "كبة"], ["Tepsi", "تبسي"], ["Masgouf", "مسكوف"], ["Maqluba", "مقلوبة"], ["Grilled chicken", "دجاج مشوي"]],
  dinner: [["Kebab", "كباب"], ["Shawarma", "شاورما"], ["Tikka", "تكة"], ["Grilled chicken", "دجاج مشوي"], ["Uruk", "عروق"], ["Falafel", "فلافل"], ["Lentil soup", "شوربة عدس"], ["Eggs with tomato", "بيض وطماطة"], ["Salad", "سلطة"], ["Dolma", "دولمة"], ["Burger", "برغر"], ["Pizza", "بيتزا"]],
};

/** One's own usual meals first, then the table's. Each dish once, in either language. */
export function dishPicks(history: readonly NamedMeal[], favs: readonly string[], slot: MealSlot, lang: Lang, limit = 12): MealPick[] {
  const own = mealPicks(history, favs, slot, 6);
  const has = new Set(own.map((p) => cleanName(p.name).toLocaleLowerCase()));
  const rest = DISH_NAMES[slot].filter(([en, ar]) => !has.has(en.toLocaleLowerCase()) && !has.has(ar)).map(([en, ar]): MealPick => ({ name: lang === "ar" ? ar : en, quality: null, fav: false, count: 0 }));
  return [...own, ...rest].slice(0, limit);
}

/** A picture for each dish on that list, for a plate that has a name and no photo. */
const DISH_ART: Record<string, string> = {
  "Eggs with tomato": "🍳", "Kahi and geymar": "🥐", Makhlama: "🍳", "Bagilla bil dihin": "🫘", "Cheese and samoon": "🥖", "Lentil soup": "🥣", Falafel: "🧆", Bamya: "🥘",
  "Rice and stew": "🍛", Dolma: "🫑", Biryani: "🍚", Tashreeb: "🍲", Quzi: "🍖", Kubba: "🥟", Tepsi: "🍆", Masgouf: "🐟", Maqluba: "🥘", "Grilled chicken": "🍗",
  Kebab: "🍢", Shawarma: "🌯", Tikka: "🍢", Uruk: "🥩", Salad: "🥗", Burger: "🍔", Pizza: "🍕",
  Fruit: "🍎", Dates: "🌴", Nuts: "🥜", Yogurt: "🥛", Cheese: "🧀", "Tea & biscuit": "🫖", Hummus: "🫘", "Dark chocolate": "🍫",
};
/** What a dish somebody typed most likely looks like, by a word in its name. */
const LIKE: readonly (readonly [RegExp, string])[] = [
  [/salad|سلطة/i, "🥗"], [/soup|شوربة|حساء/i, "🥣"], [/shawarma|شاورما|wrap|لفة|غص/i, "🌯"], [/kebab|كباب|tikka|تكة/i, "🍢"], [/fish|سمك|tuna|تونة|masgouf|مسكوف/i, "🐟"], [/chicken|دجاج/i, "🍗"], [/egg|بيض/i, "🍳"],
  [/burger|برغر|همبرغر/i, "🍔"], [/pizza|بيتزا/i, "🍕"], [/pasta|spaghetti|معكرونة|باستا/i, "🍝"], [/rice|تمن|أرز|رز/i, "🍚"], [/yogh?urt|لبن|labneh|لبنة/i, "🥛"], [/oat|شوفان|cereal/i, "🥣"], [/fruit|فواكه|فاكهة/i, "🍎"], [/dates?\b|تمر/i, "🌴"], [/bread|sandwich|خبز|صمون|سندويش|ساندويش/i, "🥪"], [/meat|لحم/i, "🥩"], [/cake|كيك|sweet|حلوى/i, "🍰"], [/nut|مكسرات/i, "🥜"], [/cheese|جبن/i, "🧀"], [/choc|كاكاو|شوكولا/i, "🍫"],
];
const ALL_KNOWN = [...Object.values(DISH_NAMES).flat(), ...SNACK_DISHES];
const KNOWN = new Map(ALL_KNOWN.flatMap((d) => [[d[0].toLocaleLowerCase(), d], [d[1], d]] as const));
/** The dish on the list this name stands for, in either language. */
const known = (name: string) => KNOWN.get(cleanName(name).toLocaleLowerCase());
/** The same dish counts as one, whichever language it was tapped in. */
export const dishKey = (name: string): string => (known(name)?.[0] ?? cleanName(name)).toLocaleLowerCase();
export const dishShown = (name: string, lang: Lang): string => known(name)?.[lang === "ar" ? 1 : 0] ?? cleanName(name);
export const dishArt = (name: string): string => { const k = known(name); return (k && DISH_ART[k[0]]) ?? LIKE.find(([like]) => like.test(name))?.[1] ?? "🍽️"; };
