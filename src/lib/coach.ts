/**
 * 100% private local Smart Coach: surfaces at most one calm, contextual daily nudge
 * from sleep debt, summer/workout hydration, bedtime drift, or evening streak rescue.
 */
export type CoachTip = {
  id: string;
  emoji: string;
  title: { en: string; ar: string };
  body: { en: string; ar: string };
  action?: { kind: "water" | "calm"; label: { en: string; ar: string } };
};

export function coachDismissKey(day: string, id: string): string {
  return `life-coach:${day}:${id}`;
}

export function pickCoachTip(input: {
  month: number; // 1..12
  hour: number;  // 0..23
  ramadan: boolean;
  workedOutToday: boolean;
  stepsToday: number;
  recentSleep: (number | null)[];
  sleepGoal: number;
  waterCount: number;
  waterGoal: number;
  rhrToday?: number | null;
  rhrBase?: number | null;
  longestOpenStreak: number;
}): CoachTip | null {
  const shortNights = input.recentSleep.filter((s): s is number => s != null && s < input.sleepGoal - 0.75).length;
  if (shortNights >= 2) {
    return {
      id: "sleep-debt",
      emoji: "😴",
      title: { en: "Take it gentle today", ar: "خذ يومك على مهلك اليوم" },
      body: { en: `${shortNights} short nights in a row — aim for bed 30m earlier tonight.`, ar: `${shortNights} ليالي نوم قصيرة — حاول تنام قبل بنص ساعة الليلة.` },
      action: { kind: "calm", label: { en: "Wind down", ar: "هدوء" } },
    };
  }
  if (input.rhrToday != null && input.rhrBase != null && input.rhrToday - input.rhrBase >= 5) {
    return {
      id: "rhr-up",
      emoji: "💓",
      title: { en: "Recovery signal", ar: "جسمك يطلب راحة" },
      body: { en: "Resting heart rate is slightly elevated. Favor a walk & extra water.", ar: "نبض الراحة أعلى شوية. مشية خفيفة وماي زيادة أفضل اليوم." },
      action: { kind: "water", label: { en: "+1 water", ar: "+1 ماي" } },
    };
  }
  if (!input.ramadan && (input.workedOutToday || input.stepsToday >= 10000 || (input.month >= 6 && input.month <= 9 && input.hour >= 12 && input.hour <= 19)) && input.waterCount < input.waterGoal + 1) {
    return {
      id: "bonus-water",
      emoji: "💧",
      title: { en: "Bonus hydration", ar: "كوب ماي زيادة" },
      body: { en: input.workedOutToday ? "Great workout! Add +1–2 extra glasses." : "Warm or active day — add an extra glass.", ar: input.workedOutToday ? "عاشت إيدك بالتمرين! زيد كوب أو كوبين ماي." : "يوم حار أو نشيط — زيد كوب ماي زيادة." },
      action: { kind: "water", label: { en: "+1 water", ar: "+1 ماي" } },
    };
  }
  if (input.hour >= 20 && input.longestOpenStreak >= 5) {
    return {
      id: "streak-rescue",
      emoji: "🔥",
      title: { en: `Keep your ${input.longestOpenStreak}-day run`, ar: `حافظ على سلسلة ${input.longestOpenStreak} يوم` },
      body: { en: "One quick habit is still open before midnight.", ar: "عادة وحدة بعد مفتوحة قبل ما يخلص اليوم." },
    };
  }
  return null;
}
