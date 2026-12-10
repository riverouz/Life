import { importWatchSet, logWeight, SEED_IDS, setSleep, tickIfUntouched } from "./actions";
import type { Day } from "./dates";
import { db } from "./db";
import {
  mayWrite,
  restingByDay,
  sleepByDay,
  stepsByDay,
  uuidFor,
  walkDays,
  watchSets,
  weightByDay,
  type HcSleep,
  type HcValue,
  type HcWorkout,
  type Imported,
} from "./health";

/** Everything read from Health Connect for one import window. */
export interface HealthBatch {
  sleep: HcSleep[];
  workouts: HcWorkout[];
  dailySteps: HcValue[];
  hourlySteps: HcValue[];
  resting: HcValue[];
  weights: HcValue[];
}

export interface ImportResult {
  sleepDays: number;
  workouts: number;
  walks: number;
  weights: number;
}

const dayKey = (day: Day) => `health:day:${day}`;

export async function readImported(day: Day): Promise<Imported> {
  const raw = (await db.meta.get(dayKey(day)))?.value;
  if (!raw) return {};
  try {
    return JSON.parse(raw) as Imported;
  } catch {
    return {};
  }
}

async function remember(day: Day, patch: Imported) {
  const cur = await readImported(day);
  await db.meta.put({ key: dayKey(day), value: JSON.stringify({ ...cur, ...patch }) });
}

/**
 * Write a batch into the book. Fills gaps and refreshes the watch's own values;
 * anything you typed, changed or cleared stays as you left it.
 */
export async function applyHealth(batch: HealthBatch, ctx: { tz: string; today: Day }): Promise<ImportResult> {
  const result: ImportResult = { sleepDays: 0, workouts: 0, walks: 0, weights: 0 };
  const notFuture = (day: Day) => day <= ctx.today;

  for (const [day, hours] of sleepByDay(batch.sleep, ctx.tz)) {
    if (!notFuture(day)) continue;
    const prev = await readImported(day);
    const current = (await db.sleep.get(day))?.hours;
    if (!mayWrite(current, prev.sleep)) continue;
    if (current !== hours) {
      await setSleep(day, hours);
      result.sleepDays++;
    }
    await remember(day, { sleep: hours });
  }

  for (const [day, kg] of weightByDay(batch.weights, ctx.tz)) {
    if (!notFuture(day)) continue;
    const prev = await readImported(day);
    const row = await db.weights.get(day);
    const current = row && !row.deleted ? row.weightKg : row?.deleted ? null : undefined;
    if (!mayWrite(current, prev.weight)) continue;
    if (current !== kg) {
      await logWeight(day, kg);
      result.weights++;
    }
    await remember(day, { weight: kg });
  }

  for (const s of watchSets(batch.workouts, ctx.tz)) {
    if (!notFuture(s.day)) continue;
    const added = await importWatchSet({
      id: await uuidFor(s.sourceKey),
      day: s.day,
      at: s.at,
      minutes: s.minutes,
      name: s.machine.name,
      emoji: s.machine.emoji,
    });
    if (added) result.workouts++;
  }

  // The seeded "5-min walk after my 12 PM pill" habit, if you still have it.
  const walk = await db.habits.get(SEED_IDS.walk);
  if (walk && !walk.archived) {
    for (const day of walkDays(batch.workouts, batch.hourlySteps, ctx.tz, walk.remindAt || "12:00")) {
      if (!notFuture(day) || day < walk.startDay) continue;
      if ((await readImported(day)).walk) continue; // ticked once; if you unticked it, that stands
      if (await tickIfUntouched(walk.id, day)) result.walks++;
      await remember(day, { walk: true });
    }
  }

  // Steps and resting heart rate are shown, not logged: they live on this phone only.
  for (const [day, steps] of stepsByDay(batch.dailySteps, ctx.tz)) if (notFuture(day)) await remember(day, { steps });
  for (const [day, bpm] of restingByDay(batch.resting, ctx.tz)) if (notFuture(day)) await remember(day, { resting: bpm });

  return result;
}
