import { shuffled, type Setup } from "./types";

/** Where "Same word" begins: something both can think of, so the first two words already have something to do with each other. */
export const THEMES: readonly (readonly [en: string, ar: string])[] = [
  ["the kitchen", "المطبخ"], ["the sea", "البحر"], ["the wedding", "الزفاف"], ["winter", "الشتاء"], ["a long road", "طريق طويل"], ["breakfast", "الفطور"], ["the market", "السوق"], ["school days", "أيام المدرسة"], ["the airport", "المطار"], ["Friday", "يوم الجمعة"],
  ["the night", "الليل"], ["a garden", "الحديقة"], ["the first day we met", "أول لقاء بيننا"], ["home", "البيت"], ["summer", "الصيف"], ["something sweet", "شيء حلو"], ["the family", "العائلة"], ["a surprise", "مفاجأة"], ["rain", "المطر"], ["the car", "السيارة"],
  ["sleep", "النوم"], ["a gift", "هدية"], ["something red", "شيء أحمر"], ["something round", "شيء دائري"], ["music", "الموسيقى"], ["the river", "النهر"], ["a guest", "ضيف"], ["the phone", "الهاتف"], ["happiness", "السعادة"], ["a film", "فيلم"],
  ["something in my pocket", "شيء في الجيب"], ["an animal", "حيوان"], ["the honeymoon", "شهر العسل"], ["childhood", "الطفولة"], ["a colour", "لون"], ["something noisy", "شيء مزعج"],
];
export const themeOf = (setup: Setup): readonly [string, string] => shuffled(THEMES, setup.seed)[0];
