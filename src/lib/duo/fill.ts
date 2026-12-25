/** What the watch already knows about a goal for two, so nobody has to type their kilometres in. */
export type Moved = { km?: number; steps?: number; trained?: boolean };

/** A step without a measured distance is taken as three quarters of a metre. */
const KM = 0.00075;
const kindOf = (title: string, unit: string | null): "km" | "steps" | "gym" | null => {
  const u = (unit ?? "").trim();
  if (title === "goal.walk" || /^(km|kms|kilomet(er|re)s?|كم|كيلومتر(ات)?)$/i.test(u)) return "km";
  if (/^steps?$|^خطو(ة|ات)$/i.test(u)) return "steps";
  return title === "goal.train" ? "gym" : null;
};

/** How much of mine the watch saw since the goal began and I haven't put in yet, in whole units. What I typed counts as part of it, so nothing is added twice. */
export function toFill(goal: { title: string; unit: string | null }, days: Iterable<Moved>, mine: number): number {
  const kind = kindOf(goal.title, goal.unit);
  if (!kind) return 0;
  let all = 0;
  for (const d of days) all += kind === "km" ? (d.km ?? (d.steps ?? 0) * KM) : kind === "steps" ? (d.steps ?? 0) : d.trained ? 1 : 0;
  // One line in the ledger holds a hundred thousand at most.
  return Math.min(100_000, Math.max(0, Math.floor(all + 1e-6) - Math.max(0, mine)));
}
