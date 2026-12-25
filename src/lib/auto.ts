/** What may tick a habit by itself: something that is noted anyway. */
export const AUTO_KINDS = ["steps", "water", "sleep", "workout", "stand", "calm", "meal"] as const;
export type AutoKind = (typeof AUTO_KINDS)[number];
/** `n` is how much of it is enough, for the kinds that count. Water and standing go by their own goal. */
export type Auto = { by: AutoKind; n?: number };

/** The kinds whose limit can be set, and how far one press goes. */
export const AUTO_STEP: Partial<Record<AutoKind, { from: number; by: number; min: number; max: number }>> = {
  steps: { from: 8000, by: 500, min: 1000, max: 30000 },
  sleep: { from: 7, by: 0.5, min: 4, max: 10 },
  calm: { from: 1, by: 1, min: 1, max: 30 },
};

export function normalizeAuto(raw: unknown): Record<string, Auto> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const out: Record<string, Auto> = {};
  for (const [id, v] of Object.entries(raw as Record<string, unknown>).slice(0, 200)) {
    const a = (v ?? {}) as { by?: unknown; n?: unknown };
    if (!(AUTO_KINDS as readonly unknown[]).includes(a.by)) continue;
    const by = a.by as AutoKind, lim = AUTO_STEP[by];
    if (!lim) out[id] = { by };
    else out[id] = { by, n: typeof a.n === "number" && Number.isFinite(a.n) ? Math.min(lim.max, Math.max(lim.min, a.n)) : lim.from };
  }
  return out;
}

/** What one day holds of the things that can tick a habit. */
export type AutoFacts = { steps?: number; water: number; waterGoal: number; sleep?: number | null; workout: boolean; stand: number; standGoal: number; /** Minutes of calm. */ calm?: number; /** A meal marked healthy. */ meal?: boolean };

export function autoMet(a: Auto, f: AutoFacts): boolean {
  switch (a.by) {
    case "steps": return (f.steps ?? 0) >= (a.n ?? AUTO_STEP.steps!.from);
    case "water": return f.water > 0 && f.water >= f.waterGoal;
    case "sleep": return (f.sleep ?? 0) >= (a.n ?? AUTO_STEP.sleep!.from);
    case "workout": return f.workout;
    case "stand": return f.stand > 0 && f.stand >= f.standGoal;
    case "calm": return (f.calm ?? 0) >= (a.n ?? AUTO_STEP.calm!.from);
    case "meal": return !!f.meal;
  }
}

/** What a ready-made name asks for by itself, so it's already chosen when the habit is added. */
export function autoFor(name: string): Auto | undefined {
  const steps = name.replace(/,/g, "").match(/(\d{4,5})\s*(?:steps|خطوة|خطوات)/i);
  if (steps) return { by: "steps", n: Number(steps[1]) };
  if (/^(gym|النادي|workout|التمرين)$/i.test(name.trim())) return { by: "workout" };
  if (/^(healthy meal|وجبة صحية)$/i.test(name.trim())) return { by: "meal" };
  if (/breath|تنفس|تنفّس/i.test(name)) return { by: "calm", n: 1 };
  return undefined;
}
