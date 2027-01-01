import { displayName, t, type Key, type Lang } from "./i18n";

/** Streak lengths worth a little party. Spaced out so they stay special. */
export const MILESTONES = [3, 7, 14, 21, 30, 50, 75, 100, 150, 200, 365] as const;

const STREAK_LINES: Record<number, string> = {
  3: "3 days in a row. That's how habits start.",
  7: "A whole week! 🔥",
  14: "Two weeks straight. This is becoming you.",
  21: "21 days. Officially a thing you do.",
  30: "30 days. A month of showing up. 🏆",
  50: "50 days. Half a hundred. Wow.",
  75: "75 days. Quietly impressive.",
  100: "100 days. Triple digits! 💯",
  150: "150 days. Legend behaviour.",
  200: "200 days. Who even are you? (Someone great.)",
  365: "A full year. 🎉🎉🎉",
};

export interface Celebration {
  emoji: string;
  text: string;
}

/**
 * What to say right after a habit was ticked for today. `streak` is the
 * current run including today; `allDone` is true when this tick finished the list.
 * A milestone beats "all done": it's rarer.
 */
export function celebrationFor(
  habit: { emoji: string; name: string },
  streak: number,
  allDone: boolean,
  total: number,
  lang: Lang = "en",
): Celebration | null {
  if ((MILESTONES as readonly number[]).includes(streak)) {
    const line = lang === "en" ? STREAK_LINES[streak] : t(lang, `cheer.${streak}` as Key);
    return { emoji: habit.emoji, text: `${displayName(habit.name, lang)}: ${line}` };
  }
  if (allDone && total > 1) return { emoji: "🎉", text: t(lang, "cheer.all") };
  return null;
}

/**
 * A weigh-in worth a cheer: reaching the goal for the first time, or a new low that crosses
 * another 5 kg down from the start. `prevLowest` is the lowest weight logged before this one.
 */
export function kgMilestone(
  startKg: number,
  prevLowest: number | null,
  kg: number,
  goalKg: number | null,
): { kind: "goal" } | { kind: "five"; down: number } | null {
  if (!Number.isFinite(startKg) || !Number.isFinite(kg) || startKg <= 0 || kg <= 0) return null;
  const prev = prevLowest != null && Number.isFinite(prevLowest) ? prevLowest : null;
  if (prev != null && kg >= prev) return null;
  const before = prev ?? startKg;
  if (goalKg != null && Number.isFinite(goalKg) && kg <= goalKg && before > goalKg) return { kind: "goal" };
  const marks = (w: number) => Math.floor((startKg - w) / 5 + 1e-9);
  if (kg < startKg && marks(kg) > marks(before) && marks(kg) >= 1) return { kind: "five", down: marks(kg) * 5 };
  return null;
}
