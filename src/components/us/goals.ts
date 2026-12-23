import type { Word } from "@/lib/duo/copy";
import type { Us } from "./useUs";

/** Ready-made goals are stored by key, so each of the two reads them in their own language. */
export const GOALS = [
  { title: "goal.walk", target: 100, unit: "unit.km" },
  { title: "goal.cook", target: 20, unit: "unit.meal" },
  { title: "goal.read", target: 500, unit: "unit.page" },
  { title: "goal.train", target: 30, unit: "unit.workout" },
] as const satisfies readonly { title: Word; target: number; unit: Word }[];

const KEYS: readonly Word[] = GOALS.flatMap((g) => [g.title, g.unit]);
export const goalText = (us: Us, text: string | null | undefined): string => {
  const k = KEYS.find((x) => x === text);
  return k ? us.w(k) : (text ?? "");
};
