// When to take the common ones, matched from the supplement's own name (English or Arabic).
// General, well-known timing only. Anything else is a question for a doctor or pharmacist.

export interface SuppTip {
  id: string;
  en: string;
  ar: string;
}

const TIPS: { id: string; match: RegExp; en: string; ar: string }[] = [
  { id: "creatine", match: /creatin|كرياتين/i, en: "Any time, every day. Not missing days matters more than the hour. Drink a bit more water.", ar: "بأي وقت، كل يوم. المهم ما تفوّت أيام أكثر من الساعة. اشرب ماي أكثر شوية." },
  { id: "whey", match: /whey|protein|واي|بروتين/i, en: "After training, or with a meal that is light on protein.", ar: "بعد التمرين، أو ويا وجبة بيها بروتين قليل." },
  { id: "vitd", match: /vit(amin)?\s*d|فيتامين\s*د|d3/i, en: "With your biggest meal. It needs a little fat to be absorbed.", ar: "ويا أكبر وجبة. يحتاج شوية دهن حتى ينمتص." },
  { id: "omega", match: /omega|fish oil|اوميغا|أوميغا|اوميجا|زيت السمك/i, en: "With a meal, which also keeps the fishy taste away.", ar: "ويا الأكل، وهم يبعّد طعم السمك." },
  { id: "magnesium", match: /magnes|مغنيسيوم|ماغنيسيوم/i, en: "In the evening. Many find it fits the wind-down.", ar: "بالليل. هواية ناس يحسونه يناسب وقت التهدئة." },
  { id: "zinc", match: /zinc|زنك/i, en: "With food. On an empty stomach it can upset it.", ar: "ويا الأكل. على معدة فارغة ممكن يزعجها." },
  { id: "iron", match: /iron|حديد/i, en: "Two hours away from tea, coffee and milk, which block it.", ar: "بعيد ساعتين عن الچاي والقهوة والحليب، لأنهم يمنعون امتصاصه." },
  { id: "vitc", match: /vit(amin)?\s*c|فيتامين\s*سي/i, en: "With a meal. It also helps iron from food get in.", ar: "ويا وجبة. ويساعد الحديد اللي بالأكل ينمتص." },
  { id: "multi", match: /multi|ملتي|متعدد/i, en: "With breakfast or lunch, not on an empty stomach.", ar: "ويا الريوگ أو الغدا، مو على معدة فارغة." },
  { id: "collagen", match: /collagen|كولاجين/i, en: "Any time. It mixes into coffee or juice.", ar: "بأي وقت. يذوب بالقهوة أو العصير." },
];

export function suppTip(name: string): SuppTip | null {
  const hit = TIPS.find((x) => x.match.test(name));
  return hit ? { id: hit.id, en: hit.en, ar: hit.ar } : null;
}

/** When a supplement belongs on the list: calming ones at night, protein after the gym, the rest in the morning. */
export function suppPart(name: string): "morning" | "day" | "evening" {
  if (/magnes|melaton|zma|ashwa|glycin|مغنيسيوم|ماغنيسيوم|ميلاتونين|اشواغندا|أشواغندا/i.test(name)) return "evening";
  if (/whey|protein|واي|بروتين/i.test(name)) return "day";
  return "morning";
}
