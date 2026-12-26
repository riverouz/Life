import { addStand, getSettings, importWatchSet, logWeight, SEED_IDS, setSleep, tickIfUntouched } from "./actions";
import { NIGHT_KIND, nightAtOf, nightHolds } from "./calm";
import { bedtimeFor, wakeFor } from "./care";
import { challengeFor, ticked } from "./challenge";
import { daysBetween, type Day } from "./dates";
import { db } from "./db";
import { getPrefs, putEntry } from "./entries";
import {
  inBedOnTime,
  mayWrite,
  nights,
  standHoursByDay,
  walkDaysAnyTime,
  wokeOnTime,
  restingByDay,
  sleepByDay,
  stepsByDay,
  uuidFor,
  walkDays,
  fatByDay,
  kmByDay,
  oxygenByMorning,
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
  /** Android build 11 and later; missing on older installs. */
  distance?: HcValue[];
  oxygen?: HcValue[];
  bodyFat?: HcValue[];
}

export interface ImportResult {
  sleepDays: number;
  workouts: number;
  walks: number;
  weights: number;
  /** Habits and challenge days the watch settled for you (wake-up, bedtime, walks). */
  ticks: number;
}

/** Habits the watch can settle, by what they're called. */
export const WALK_HABIT = /\bwalk|\bsteps\b|مشي|مشية|خطوات/i;
export const WAKE_HABIT = /\bwak(e|ing)\b|\bget up\b|\bup by\b|الگعدة|اگعد|اصحى|الصحيان|الاستيقاظ|استيقظ/i;
export const BEDTIME_HABIT = /\b(in|to) bed\b|bedtime|\bsleep by\b|\basleep by\b|lights out|بالفراش|انام|وقت النوم|في السرير|موعد النوم/i;
const NOT_BEDTIME = /phone|screen|موبايل|تلفون|هاتف|شاشة/i;
const MIDNIGHT = /midnight|نص الليل|منتصف الليل|12 ?am/i;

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
  const result: ImportResult = { sleepDays: 0, workouts: 0, walks: 0, weights: 0, ticks: 0 };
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

  // The seeded walk habit, if you still have it.
  const walk = await db.habits.get(SEED_IDS.walk);
  if (walk && !walk.archived) {
    for (const day of walkDays(batch.workouts, batch.hourlySteps, ctx.tz, walk.remindAt || "12:00")) {
      if (!notFuture(day) || day < walk.startDay) continue;
      if ((await readImported(day)).walk) continue; // ticked once; if you unticked it, that stands
      if (await tickIfUntouched(walk.id, day)) result.walks++;
      await remember(day, { walk: true });
    }
  }

  // Stand-ups: hours with movement in them fill the counter. Taps you add on top stay;
  // if you took some off, the watch only puts them back when it sees a new hour.
  for (const [day, n] of standHoursByDay(batch.hourlySteps, ctx.tz)) {
    if (!notFuture(day)) continue;
    const prev = (await readImported(day)).standHours ?? 0;
    if (n > prev) {
      const cur = (await db.stands.get(day))?.count ?? 0;
      if (n > cur) await addStand(day, n - cur);
    }
    await remember(day, { standHours: n });
  }

  const night = nights(batch.sleep, ctx.tz).filter((x) => notFuture(x.wakeDay));
  for (const x of night) await remember(x.wakeDay, {
    wake: x.wake,
    bed: x.bedMin,
    ...(x.deep != null ? { deep: x.deep } : {}),
    ...(x.rem != null ? { rem: x.rem } : {}),
    ...(x.light != null ? { light: x.light } : {}),
    ...(x.awakeMin != null ? { awakeMin: x.awakeMin } : {}),
    ...(x.efficiency != null ? { efficiency: x.efficiency } : {}),
  });

  const prefs = await getPrefs();
  const settings = await getSettings();
  const bedFor = (day: Day) => bedtimeFor(prefs, daysBetween(day, settings.weddingDate));
  const wakeOn = (day: Day) => wakeFor(prefs, daysBetween(day, settings.weddingDate));
  const tick = async (habitId: string, day: Day, start: Day) => {
    if (!notFuture(day) || day < start) return;
    if (await tickIfUntouched(habitId, day)) result.ticks++;
  };

  // Your own wake-up, bedtime and walking habits, by name. A tick you took off stays off.
  const habits = (await db.habits.toArray()).filter((h) => !h.archived && h.kind !== "supplement" && h.id !== SEED_IDS.walk);
  for (const h of habits) {
    if (prefs.auto[h.id]) continue; // it says itself what ticks it
    if (WAKE_HABIT.test(h.name)) {
      for (const x of night) {
        const target = h.remindAt || wakeOn(x.wakeDay);
        if (wokeOnTime(x.wake, target, 30) || (x.wake < target && x.wake >= "04:00")) await tick(h.id, x.wakeDay, h.startDay);
      }
    } else if (BEDTIME_HABIT.test(h.name) && !NOT_BEDTIME.test(h.name)) {
      for (const x of night) {
        const target = MIDNIGHT.test(h.name) ? "00:00" : h.remindAt || bedFor(x.bedDay);
        if (inBedOnTime(x.bedMin, target, 15)) await tick(h.id, x.bedDay, h.startDay);
      }
    } else if (WALK_HABIT.test(h.name)) {
      const days = h.remindAt ? walkDays(batch.workouts, batch.hourlySteps, ctx.tz, h.remindAt) : walkDaysAnyTime(batch.workouts, batch.hourlySteps, ctx.tz);
      for (const day of days) await tick(h.id, day, h.startDay);
    }
  }

  // The weekly challenge, when the watch can tell: same wake-up time, in bed by bedtime, a 20-minute walk.
  const walk20 = walkDaysAnyTime(batch.workouts, batch.hourlySteps, ctx.tz, 20);
  const candidates = new Map<Day, Set<string>>();
  const add = (day: Day, id: string) => notFuture(day) && candidates.set(day, (candidates.get(day) ?? new Set()).add(id));
  for (const x of night) {
    if (wokeOnTime(x.wake, wakeOn(x.wakeDay), 30)) add(x.wakeDay, "early");
    if (inBedOnTime(x.bedMin, bedFor(x.bedDay), 15)) add(x.bedDay, "sleep");
  }
  for (const day of walk20) add(day, "walk");
  for (const [day, ids] of candidates) {
    const start = challengeFor(day).weekStart;
    const id = `challenge-${start}`;
    const entry = await db.entries.get(id);
    const live = entry && !entry.deleted ? entry : undefined;
    const swaps = typeof live?.data.swaps === "number" ? live.data.swaps : 0;
    const week = challengeFor(day, swaps);
    if (!ids.has(week.challenge.id)) continue;
    if ((await readImported(day)).chal) continue; // ticked once; an untick stands
    const done = ticked(live?.data.days, week.days);
    if (!done.includes(day)) {
      await putEntry({ id, kind: "challenge", day: start, data: { ...(live?.data ?? {}), days: [...done, day].sort(), swaps, cid: week.challenge.id } });
      result.ticks++;
    }
    await remember(day, { chal: true });
  }

  // Steps and resting heart rate are shown, not logged: they live on this phone only.
  for (const [day, steps] of stepsByDay(batch.dailySteps, ctx.tz)) if (notFuture(day)) await remember(day, { steps });
  for (const [day, bpm] of restingByDay(batch.resting, ctx.tz)) if (notFuture(day)) await remember(day, { resting: bpm });
  for (const [day, km] of kmByDay(batch.distance ?? [], ctx.tz)) if (notFuture(day)) await remember(day, { km });
  for (const [day, spo2] of oxygenByMorning(batch.oxygen ?? [], ctx.tz)) if (notFuture(day)) await remember(day, { spo2 });
  for (const [day, fat] of fatByDay(batch.bodyFat ?? [], ctx.tz)) if (notFuture(day)) await remember(day, { fat });

  return result;
}

/** Body-fat readings the watch or a smart scale passed on, oldest first. This phone only. */
export async function watchFat(): Promise<{ day: Day; pct: number }[]> {
  const rows = await db.meta.where("key").startsWith("health:day:").toArray();
  const out: { day: Day; pct: number }[] = [];
  for (const r of rows) {
    try {
      const v = JSON.parse(r.value) as Imported;
      if (typeof v.fat === "number") out.push({ day: r.key.slice("health:day:".length), pct: v.fat });
    } catch {
      // a broken row says nothing
    }
  }
  return out.sort((a, b) => (a.day < b.day ? -1 : 1));
}

/** Everything the watch left, by day, from `from` on. */
export async function watchDays(from: Day): Promise<Map<Day, Imported>> {
  const rows = await db.meta.where("key").between(dayKey(from), "health:day:\uffff").toArray();
  const out = new Map<Day, Imported>();
  for (const r of rows) {
    try {
      out.set(r.key.slice("health:day:".length), JSON.parse(r.value) as Imported);
    } catch {
      // a broken row says nothing
    }
  }
  // A night told by hand stands before what the watch saw, for as long as its hours do.
  const told = (await db.entries.where("kind").equals(NIGHT_KIND).toArray()).filter((x) => !!x.day && x.day >= from), slept = told.length ? await db.sleep.bulkGet(told.map((x) => x.day!)) : [];
  for (const [i, e] of told.entries()) {
    const n = nightAtOf(e), day = e.day!;
    if (n && nightHolds(n, slept[i]?.hours)) out.set(day, { ...out.get(day), bed: n.bed, wake: n.wake });
  }
  return out;
}
