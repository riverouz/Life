import type { PoseId } from "@/components/us/pea/poses";

/** What each drawn sticker is called: read out, never written on the screen. */
export const POSE_NAMES: Record<PoseId, [en: string, ar: string]> = {
  tea: ["Good morning, with tea", "صباح الخير مع الشاي"], night: ["Good night", "تصبح على خير"], coming: ["On my way", "في الطريق إليك"], hungry: ["Hungry", "جائع"],
  flowers: ["Flowers for you", "زهور لك"], heart: ["A big heart", "قلب كبير"], yes: ["Yes", "نعم"], no: ["No", "لا"], thanks: ["Thank you", "شكرًا"], sorry: ["Sorry", "آسف"],
  waiting: ["Waiting", "في الانتظار"], busy: ["Busy working", "مشغول بالعمل"], gym: ["At the gym", "في النادي الرياضي"], gloomy: ["Gloomy", "حزين"], angry: ["Angry", "غاضب"], surprise: ["Surprise", "مفاجأة"],
  tired: ["Worn out", "متعب جدًا"], balloons: ["Congratulations", "تهانينا"], dance: ["Dancing", "رقص"], call: ["Call me", "اتصل بي"],
  hug: ["A hug", "عناق"], kiss: ["A kiss", "قبلة"], five: ["High five", "ضربة كف"], rain: ["Under one umbrella", "تحت مظلة واحدة"], sofa: ["An evening on the sofa", "سهرة على الأريكة"], miss: ["I miss you", "اشتقت إليك"],
};
