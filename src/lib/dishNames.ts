import type { MealSlot } from "./db";
import type { Lang } from "./i18n";
import { cleanName, mealPicks, type MealPick, type NamedMeal } from "./meals";

/** What's on an Iraqi table at each meal, the most usual first. They fill the row of names until there are enough of one's own. */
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
