/** Training phases counted back from the wedding, so the last weeks stay safe and fresh. */
export type Phase = "build" | "shape" | "taper" | "after";

export function trainingPhase(left: number): { phase: Phase; weeksLeft: number; weeksInPhase: number } {
  const weeksLeft = Math.max(0, Math.ceil(left / 7));
  if (left < 0) return { phase: "after", weeksLeft: 0, weeksInPhase: 0 };
  if (left <= 14) return { phase: "taper", weeksLeft, weeksInPhase: weeksLeft };
  if (left <= 56) return { phase: "shape", weeksLeft, weeksInPhase: Math.ceil((left - 14) / 7) };
  return { phase: "build", weeksLeft, weeksInPhase: Math.ceil((left - 56) / 7) };
}
