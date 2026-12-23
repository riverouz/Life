import type { RevealState } from "./rules";

/** The day in four parts. Home puts something else first in each. */
export type Part = "morning" | "noon" | "evening" | "night";
export function partOf24(hour: number): Part {
  if (hour >= 4 && hour < 11) return "morning";
  if (hour >= 11 && hour < 17) return "noon";
  if (hour >= 17 && hour < 21) return "evening";
  return "night";
}

export type Card = "sleep" | "plate" | "question" | "game";
export type Situation = {
  part: Part;
  /** Last night is noted. null when sleep isn't kept at all. */
  slept: boolean | null;
  plate: RevealState;
  question: RevealState | null;
};

/**
 * What comes first on Home, then the rest in order. Mornings ask about the night until it's noted,
 * the middle of the day is for the plates, and the night is for the question. Once a card has
 * nothing left to do, the next one that has takes its place.
 */
export function homeOrder({ part, slept, plate, question }: Situation): Card[] {
  const open: Record<Card, boolean> = {
    sleep: slept === false && part === "morning",
    plate: plate === "empty" || plate === "theirs",
    question: question === "empty" || question === "theirs",
    game: true,
  };
  const byPart: Record<Part, Card[]> = {
    morning: ["sleep", "plate", "question"],
    noon: ["plate", "question"],
    evening: ["plate", "question"],
    night: ["question", "plate"],
  };
  const line = byPart[part].filter((c) => c !== "question" || question !== null);
  const first = line.find((c) => open[c]) ?? line.find((c) => c !== "sleep") ?? "plate";
  const rest: Card[] = ["plate", "question", "game"];
  return [first, ...rest.filter((c) => c !== first && (c !== "question" || question !== null))];
}

/** How long a bar is, from 0 to 1. Each number is measured against a good day of its own, or the bigger of the two when they pass it. */
const GOOD: Record<string, number> = { steps: 8000, sleep: 480, water: 8, habits: 100, stand: 8, energy: 5, drinks: 5 };
export function barOf(key: string, value: number, other: number, goal?: number): number {
  const full = Math.max(goal || GOOD[key] || 1, value, other);
  return Math.max(0, Math.min(1, value / full));
}
