import { addDays, type Day } from "./dates";

/** Everything the badges look at, already counted. */
export interface BadgeFacts {
  weighIns: number;
  /** Kilos down from the starting weight (0 if up). */
  lostKg: number;
  workouts: number;
  /** Days the water goal was met. */
  waterDays: Iterable<Day>;
  /** Days with 7 hours of sleep or more. */
  goodSleepDays: Iterable<Day>;
  breaths: number;
  cravingsBeaten: number;
  letters: number;
  photos: number;
  measures: number;
  journal: number;
  gratitude: number;
  groomDays: number;
  /** The longest run any habit has had. */
  bestStreak: number;
  /** Weekly challenges won. */
  challengesWon: number;
  speechRuns: number;
  /** Worries let go from the worry box. */
  worriesLetGo: number;
  /** Minutes of dance practice logged. */
  danceMin?: number;
  /** One-minute wall stands finished on the posture card. */
  postureStands?: number;
}

type Rule = { id: string; emoji: string; target: number; have: (f: BadgeFacts) => number };

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

/** Longest run of consecutive days in a set. */
export function longestRun(days: Iterable<Day>): number {
  const set = new Set<Day>();
  for (const d of days) if (ISO_DAY.test(d)) set.add(d);
  let best = 0;
  for (const d of set) {
    if (set.has(addDays(d, -1))) continue;
    let n = 1;
    while (set.has(addDays(d, n))) n++;
    best = Math.max(best, n);
  }
  return best;
}

export const BADGES: readonly Rule[] = [
  { id: "firstWeigh", emoji: "⚖️", target: 1, have: (f) => f.weighIns },
  { id: "lost2", emoji: "🪶", target: 2, have: (f) => f.lostKg },
  { id: "lost5", emoji: "🌱", target: 5, have: (f) => f.lostKg },
  { id: "lost10", emoji: "👑", target: 10, have: (f) => f.lostKg },
  { id: "water7", emoji: "💧", target: 7, have: (f) => longestRun(f.waterDays) },
  { id: "sleep7", emoji: "🌙", target: 7, have: (f) => longestRun(f.goodSleepDays) },
  { id: "gym10", emoji: "🏋️", target: 10, have: (f) => f.workouts },
  { id: "gym30", emoji: "🔥", target: 30, have: (f) => f.workouts },
  { id: "streak21", emoji: "🔗", target: 21, have: (f) => f.bestStreak },
  { id: "breathe10", emoji: "🫧", target: 10, have: (f) => f.breaths },
  { id: "crave5", emoji: "🛡️", target: 5, have: (f) => f.cravingsBeaten },
  { id: "journal7", emoji: "📓", target: 7, have: (f) => f.journal },
  { id: "grateful14", emoji: "🙏", target: 14, have: (f) => f.gratitude },
  { id: "groom14", emoji: "✨", target: 14, have: (f) => f.groomDays },
  { id: "photo", emoji: "📸", target: 1, have: (f) => f.photos },
  { id: "tape", emoji: "📏", target: 1, have: (f) => f.measures },
  { id: "letter", emoji: "💌", target: 1, have: (f) => f.letters },
  { id: "chal1", emoji: "🏆", target: 1, have: (f) => f.challengesWon },
  { id: "chal4", emoji: "🎖️", target: 4, have: (f) => f.challengesWon },
  { id: "mic", emoji: "🎤", target: 5, have: (f) => f.speechRuns },
  { id: "lighter", emoji: "🎈", target: 5, have: (f) => f.worriesLetGo },
  { id: "dance", emoji: "💃", target: 60, have: (f) => f.danceMin ?? 0 },
  { id: "tall", emoji: "🧍", target: 7, have: (f) => f.postureStands ?? 0 },
];

export interface Badge {
  id: string;
  emoji: string;
  have: number;
  target: number;
  earned: boolean;
}

/** Every badge with how close it is, earned ones first. */
export function badgeList(f: BadgeFacts): Badge[] {
  return BADGES.map((b) => {
    const raw = b.have(f);
    const have = Number.isFinite(raw) ? Math.max(0, raw) : 0;
    return { id: b.id, emoji: b.emoji, have: Math.min(have, b.target), target: b.target, earned: have >= b.target };
  }).sort((a, b) => Number(b.earned) - Number(a.earned) || b.have / b.target - a.have / a.target);
}
