import { t, type Lang } from "./i18n";

export interface SaturdayFacts {
  habitPct: number | null;
  gymDone: number;
  gymGoal: number;
  waterHit: number;
  /** This week's average minus the week before. Negative means the scale went down. */
  weightDelta: number | null;
  waistDelta: number | null;
}

/** One sentence for Saturday morning. The week it describes already ended. */
export function saturdaySentence(facts: SaturdayFacts, lang: Lang = "en"): string {
  const quiet = facts.habitPct == null && facts.gymDone === 0 && facts.waterHit === 0 && facts.weightDelta == null && facts.waistDelta == null;
  if (quiet) return t(lang, "sat.quiet");
  const sign = (n: number) => (n < 0 ? "−" : "+");
  let extra = "";
  if (facts.weightDelta != null && Math.abs(facts.weightDelta) >= 0.05) {
    extra += t(lang, "sat.scale", { sign: sign(facts.weightDelta), n: Math.abs(facts.weightDelta).toFixed(1) });
  }
  if (facts.waistDelta != null && Math.abs(facts.waistDelta) >= 0.1) {
    extra += t(lang, "sat.waist", { sign: sign(facts.waistDelta), n: Math.abs(facts.waistDelta).toFixed(1) });
  }
  return t(lang, "sat.line", {
    habits: facts.habitPct == null ? t(lang, "sat.none") : `${facts.habitPct}%`,
    gym: t(lang, "sat.gym", { done: facts.gymDone, goal: facts.gymGoal }),
    water: t(lang, "sat.water", { n: facts.waterHit }),
    extra,
  });
}
