import type { Day } from "./dates";
import type { MachineKind, WorkoutSet } from "./db";

export interface Session {
  day: Day;
  sets: WorkoutSet[]; // oldest first
}

const live = (sets: WorkoutSet[]) => sets.filter((s) => !s.deleted);

/** One machine's sessions, newest day first. */
export function sessionsFor(sets: WorkoutSet[], machineId: string): Session[] {
  const byDay = new Map<Day, WorkoutSet[]>();
  for (const s of live(sets)) {
    if (s.machineId !== machineId) continue;
    if (!byDay.has(s.day)) byDay.set(s.day, []);
    byDay.get(s.day)!.push(s);
  }
  return [...byDay.entries()]
    .map(([day, ss]) => ({ day, sets: ss.sort((a, b) => a.at.localeCompare(b.at)) }))
    .sort((a, b) => b.day.localeCompare(a.day));
}

/** Days with at least one set. */
export function workoutDays(sets: WorkoutSet[]): Set<Day> {
  return new Set(live(sets).map((s) => s.day));
}

/** The most recent day before today that has sets, oldest set first. */
export function lastSessionBefore(sets: WorkoutSet[], today: Day): { day: Day; sets: WorkoutSet[] } | null {
  const day = [...workoutDays(sets)].filter((d) => d < today).sort().at(-1);
  if (!day) return null;
  return { day, sets: live(sets).filter((s) => s.day === day).sort((a, b) => a.at.localeCompare(b.at)) };
}

export const kg = (x: number) => `${Number(x.toFixed(2))}`;

export function weightLabel(w: number | null) {
  return !w ? "bodyweight" : `${kg(w)} kg`;
}

/** "3 × 10 @ 30 kg", "30 kg × 10, 10, 8", "30×10 · 35×6", "25 min". */
export function summarize(sets: WorkoutSet[], kind: MachineKind): string {
  const ss = live(sets);
  if (!ss.length) return "";
  if (kind === "cardio") {
    const total = ss.reduce((t, s) => t + (s.minutes ?? 0), 0);
    return `${kg(total)} min`;
  }
  const weights = new Set(ss.map((s) => s.weightKg ?? 0));
  const reps = ss.map((s) => s.reps ?? 0);
  if (weights.size === 1) {
    const w = weightLabel(ss[0].weightKg);
    if (new Set(reps).size === 1) return `${ss.length} × ${reps[0]} @ ${w}`;
    return `${w} × ${reps.join(", ")}`;
  }
  return ss.map((s) => `${s.weightKg ? kg(s.weightKg) : "BW"}×${s.reps ?? 0}`).join(" · ");
}

export function topWeight(sets: WorkoutSet[]): number {
  return live(sets).reduce((m, s) => Math.max(m, s.weightKg ?? 0), 0);
}

export interface Prefill {
  weightKg: number;
  reps: number;
  minutes: number;
  /** A gentle progression nudge, when it's earned. */
  hint?: { text: string; weightKg?: number; minutes?: number };
}

export const REPS_TO_PROGRESS = 12;

/**
 * What the set sheet starts with: the last set you did (today, else last session),
 * plus a nudge when every set last session hit 12+ reps.
 */
export function prefill(sessions: Session[], kind: MachineKind, today: Day): Prefill {
  const todays = sessions.find((s) => s.day === today);
  const previous = sessions.find((s) => s.day < today);
  const ref = (todays ?? previous)?.sets.at(-1);
  const base: Prefill = {
    weightKg: ref?.weightKg ?? 20,
    reps: ref?.reps ?? 10,
    minutes: ref?.minutes ?? 15,
  };
  if (todays || !previous) return base; // mid-session or first time: no nudges

  if (kind === "strength") {
    const sets = previous.sets;
    const top = topWeight(sets);
    if (sets.length >= 2 && sets.every((s) => (s.reps ?? 0) >= REPS_TO_PROGRESS)) {
      if (top > 0) {
        const step = top < 10 ? 1 : 2.5;
        const next = Number((top + step).toFixed(2));
        return { ...base, hint: { text: `Every set hit ${REPS_TO_PROGRESS}+ reps last time. Try ${kg(next)} kg?`, weightKg: next } };
      }
      return { ...base, hint: { text: `Every set hit ${REPS_TO_PROGRESS}+ reps last time. Strong. Add a rep or two?` } };
    }
  } else {
    const total = previous.sets.reduce((t, s) => t + (s.minutes ?? 0), 0);
    if (total >= 20) return { ...base, hint: { text: `${kg(total)} min last time. Try ${kg(total + 5)} today?`, minutes: total + 5 } };
  }
  return base;
}
