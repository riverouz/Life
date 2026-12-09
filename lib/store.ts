import { randomUUID } from "node:crypto";
import { sql } from "./db";
import { HttpError } from "./errors";
import { HABITS, SWAPS } from "./habits";
import { STARTER } from "./starter";
import {
  PLAN_START,
  addDays,
  analyze,
  asBool,
  asDay,
  asNumber,
  cleanInt,
  cleanNumber,
  cleanText,
  dateLabel,
  diffDays,
  isISODate,
  longDate,
  paceInfo,
  rangeLabel,
  swapFor,
  visibleWeekStart,
  weekday,
  weekStartFor,
} from "./rules";
import type { HabitSlug, LifeState, Profile, WeekDay, WeightPoint } from "./types";

type Viewer = { name: string; simulated: boolean; stage: "production" | "preview" };

type Row = Record<string, unknown>;

export async function getState(owner: string, viewer: Viewer, day: string, week: string | null): Promise<LifeState> {
  await ensureProfile(owner);
  const profile = await readProfile(owner);
  const weekStart = visibleWeekStart(day, week, PLAN_START);
  const glanceStart = weekStartFor(day, PLAN_START);

  const [checkins, weightRows, fuelRows, sleepRows, machineRows, workoutRows, journalRows] = await Promise.all([
    sql<Row>(
      "select habit_slug, day, done from checkins where owner = $1 and day <= $2",
      [owner, day],
    ),
    sql<Row>("select day, kg from weights where owner = $1 order by day", [owner]),
    sql<Row>("select protein, creatine, swap_done from fuel_logs where owner = $1 and day = $2", [owner, day]),
    sql<Row>(
      "select hours, screens_down, lights_low, bedtime_kept, note from sleep_logs where owner = $1 and day = $2",
      [owner, day],
    ),
    sql<Row>("select id, name, note from machines where owner = $1 order by created_at, id", [owner]),
    sql<Row>(
      "select id, day, label, minutes, note from workouts where owner = $1 and day >= $2 and day <= $3 order by day desc, id desc",
      [owner, addDays(day, -45), day],
    ),
    sql<Row>("select body from journal where owner = $1 and day = $2", [owner, day]),
  ]);

  const water = new Set<string>();
  const walk = new Set<string>();
  for (const row of checkins) {
    if (!asBool(row.done)) continue;
    const marked = asDay(row.day);
    if (!marked || marked > day) continue;
    if (row.habit_slug === "water") water.add(marked);
    if (row.habit_slug === "walk") walk.add(marked);
  }
  const doneDays = [...water].filter((marked) => walk.has(marked));
  const summary = analyze(doneDays, day, PLAN_START);
  const weights = weightRows
    .map((row) => {
      const marked = asDay(row.day);
      const kg = asNumber(row.kg);
      if (!marked || kg == null) return null;
      return { day: marked, kg: Math.round(kg * 10) / 10 };
    })
    .filter((row): row is { day: string; kg: number } => row !== null);

  const chart: WeightPoint[] = weights.map((point) => ({ ...point, source: "log" as const }));
  if (
    profile.startWeightKg != null &&
    profile.startWeightOn &&
    !chart.some((point) => point.day === profile.startWeightOn)
  ) {
    chart.push({ day: profile.startWeightOn, kg: profile.startWeightKg, source: "start" });
  }
  chart.sort((a, b) => a.day.localeCompare(b.day));

  const latestWeight = weights.length > 0 ? weights[weights.length - 1] ?? null : null;
  const basis = latestWeight?.kg ?? profile.startWeightKg;
  const goalSet = profile.goalWeightKg != null;
  const atGoal = goalSet && basis != null && profile.goalWeightKg != null && basis <= profile.goalWeightKg;
  const pace =
    basis != null && profile.goalWeightKg != null && profile.weddingOn
      ? paceInfo(basis, profile.goalWeightKg, day, profile.weddingOn)
      : null;

  const fuel = fuelRows[0];
  const sleep = sleepRows[0];
  const currentBlock = Math.floor(diffDays(PLAN_START, weekStart) / 7) + 1;
  const latestAllowed = weekStartFor(addDays(weekStartFor(day, PLAN_START), 7 * 16), PLAN_START);

  return {
    day,
    planStart: PLAN_START,
    planStartLabel: longDate(PLAN_START),
    weekNumber: summary.weekNumber,
    weekStart,
    weekLabel: `Week ${currentBlock} · ${rangeLabel(weekStart, addDays(weekStart, 6))}`,
    weekPrev: weekStart <= PLAN_START ? null : addDays(weekStart, -7),
    weekNext: weekStart >= latestAllowed ? null : addDays(weekStart, 7),
    streak: summary.streak,
    todayDone: water.has(day) && walk.has(day),
    warning: summary.warning,
    suggestFuel: summary.suggestFuel && !profile.fuelOn,
    viewer: {
      name: viewer.name,
      stage: viewer.stage,
    },
    profile,
    habits: HABITS.map((habit) => ({
      slug: habit.slug,
      title: habit.title,
      detail: habit.detail,
      done: habit.slug === "water" ? water.has(day) : walk.has(day),
    })),
    glance: buildWeek(glanceStart, day, water, walk),
    week: buildWeek(weekStart, day, water, walk),
    countdown: profile.weddingOn
      ? { days: diffDays(day, profile.weddingOn), weddingOn: profile.weddingOn }
      : null,
    pace,
    atGoal,
    goalSet,
    weights,
    latestWeight,
    chart,
    fuel: {
      protein: fuel ? asBool(fuel.protein) : false,
      creatine: fuel ? asBool(fuel.creatine) : false,
      swapDone: fuel ? asBool(fuel.swap_done) : false,
      swap: swapFor(day, SWAPS),
    },
    sleep: {
      hours: sleep ? asNumber(sleep.hours) : null,
      screensDown: sleep ? asBool(sleep.screens_down) : false,
      lightsLow: sleep ? asBool(sleep.lights_low) : false,
      bedtimeKept: sleep ? asBool(sleep.bedtime_kept) : false,
      note: sleep && typeof sleep.note === "string" ? sleep.note : "",
    },
    machines: machineRows
      .map((row) => ({
        id: String(row.id ?? ""),
        name: String(row.name ?? ""),
        note: String(row.note ?? ""),
      }))
      .filter((row) => row.id !== ""),
    workouts: workoutRows
      .map((row) => {
        const marked = asDay(row.day);
        const minutes = asNumber(row.minutes);
        if (!marked || minutes == null) return null;
        return {
          id: String(row.id ?? ""),
          day: marked,
          label: String(row.label ?? ""),
          minutes: Math.round(minutes),
          note: String(row.note ?? ""),
        };
      })
      .filter((row): row is LifeState["workouts"][number] => row !== null && row.id !== ""),
    journal: journalRows[0] && typeof journalRows[0].body === "string" ? journalRows[0].body : "",
  };
}

function buildWeek(start: string, today: string, water: Set<string>, walk: Set<string>): WeekDay[] {
  return Array.from({ length: 7 }, (_, index) => {
    const marked = addDays(start, index);
    return {
      day: marked,
      weekday: weekday(marked),
      dateLabel: dateLabel(marked),
      water: water.has(marked),
      walk: walk.has(marked),
      isToday: marked === today,
      isFuture: marked > today,
    };
  });
}

export async function applyAction(
  owner: string,
  viewer: Viewer,
  body: Record<string, unknown>,
): Promise<LifeState> {
  const day = body.day;
  if (!isISODate(day)) throw new HttpError(400, "That day doesn't look right.");
  const week = typeof body.week === "string" ? body.week : null;
  const action = body.action;

  switch (action) {
    case "checkin":
      await writeCheckin(owner, day, body);
      break;
    case "weight":
      await writeWeight(owner, day, body);
      break;
    case "profile":
      await writeProfile(owner, body);
      break;
    case "phases":
      await writePhases(owner, body);
      break;
    case "fuel":
      await writeFuel(owner, day, body);
      break;
    case "sleep":
      await writeSleep(owner, day, body);
      break;
    case "journal":
      await writeJournal(owner, day, body);
      break;
    case "machine":
      await writeMachine(owner, body);
      break;
    case "workout":
      await writeWorkout(owner, day, body);
      break;
    default:
      throw new HttpError(400, "Unknown change.");
  }

  return getState(owner, viewer, day, week);
}

async function writeCheckin(owner: string, today: string, body: Record<string, unknown>) {
  const slug = body.slug;
  if (slug !== "water" && slug !== "walk") throw new HttpError(400, "Unknown habit.");
  const habitDay = isISODate(body.habitDay) ? body.habitDay : today;
  if (habitDay > today) throw new HttpError(400, "That day hasn't happened.");
  const done = body.done === true;
  await sql(
    `insert into checkins (owner, habit_slug, day, done)
     values ($1, $2, $3, $4)
     on conflict (owner, habit_slug, day) do update set done = excluded.done`,
    [owner, slug satisfies HabitSlug, habitDay, done],
  );
}

async function writeWeight(owner: string, today: string, body: Record<string, unknown>) {
  const weighDay = isISODate(body.weighDay) ? body.weighDay : today;
  if (weighDay > today) throw new HttpError(400, "That day hasn't happened.");
  const kg = cleanNumber(body.kg, 35, 250);
  if (kg == null) throw new HttpError(400, "Weight needs to be between 35 and 250 kg.");
  await sql(
    `insert into weights (owner, day, kg) values ($1, $2, $3)
     on conflict (owner, day) do update set kg = excluded.kg`,
    [owner, weighDay, kg],
  );
}

async function writeProfile(owner: string, body: Record<string, unknown>) {
  const preferredName = cleanText(body.preferredName, 40);
  const heightCm = optionalNumber(body.heightCm, 120, 230, "Height needs to be between 120 and 230 cm.");
  const startWeightKg = optionalNumber(body.startWeightKg, 35, 250, "Starting weight looks off.");
  const goalWeightKg = optionalNumber(body.goalWeightKg, 40, 200, "Goal weight looks off.");
  const deskHours = optionalNumber(body.deskHours, 0, 24, "Desk hours need to be between 0 and 24.");
  const startWeightOn = optionalDate(body.startWeightOn);
  const weddingOn = optionalDate(body.weddingOn);
  await sql(
    `update profiles set
       preferred_name = $2,
       height_cm = $3,
       start_weight_kg = $4,
       start_weight_on = $5,
       goal_weight_kg = $6,
       wedding_on = $7,
       desk_hours = $8
     where owner = $1`,
    [owner, preferredName, heightCm, startWeightKg, startWeightOn, goalWeightKg, weddingOn, deskHours],
  );
}

function optionalNumber(value: unknown, min: number, max: number, message: string): number | null {
  if (value == null || value === "") return null;
  const parsed = cleanNumber(value, min, max);
  if (parsed == null) throw new HttpError(400, message);
  return parsed;
}

function optionalDate(value: unknown): string | null {
  if (value == null || value === "") return null;
  if (!isISODate(value)) throw new HttpError(400, "That date doesn't look right.");
  return value;
}

async function writePhases(owner: string, body: Record<string, unknown>) {
  const current = await readProfile(owner);
  const fuelOn = typeof body.fuelOn === "boolean" ? body.fuelOn : current.fuelOn;
  const mealsOn = typeof body.mealsOn === "boolean" ? body.mealsOn : current.mealsOn;
  const sleepOn = typeof body.sleepOn === "boolean" ? body.sleepOn : current.sleepOn;
  const gymOn = typeof body.gymOn === "boolean" ? body.gymOn : current.gymOn;
  await sql(
    `update profiles set fuel_on = $2, meals_on = $3, sleep_on = $4, gym_on = $5 where owner = $1`,
    [owner, fuelOn, mealsOn, sleepOn, gymOn],
  );
}

async function writeFuel(owner: string, day: string, body: Record<string, unknown>) {
  const existing = await sql<Row>(
    "select protein, creatine, swap_done from fuel_logs where owner = $1 and day = $2",
    [owner, day],
  );
  const row = existing[0];
  const protein = typeof body.protein === "boolean" ? body.protein : row ? asBool(row.protein) : false;
  const creatine = typeof body.creatine === "boolean" ? body.creatine : row ? asBool(row.creatine) : false;
  const swapDone = typeof body.swapDone === "boolean" ? body.swapDone : row ? asBool(row.swap_done) : false;
  await sql(
    `insert into fuel_logs (owner, day, protein, creatine, swap_done)
     values ($1, $2, $3, $4, $5)
     on conflict (owner, day) do update set
       protein = excluded.protein,
       creatine = excluded.creatine,
       swap_done = excluded.swap_done`,
    [owner, day, protein, creatine, swapDone],
  );
}

async function writeSleep(owner: string, day: string, body: Record<string, unknown>) {
  const existing = await sql<Row>(
    "select hours, screens_down, lights_low, bedtime_kept, note from sleep_logs where owner = $1 and day = $2",
    [owner, day],
  );
  const row = existing[0];
  let hours = row ? asNumber(row.hours) : null;
  if (Object.prototype.hasOwnProperty.call(body, "hours")) {
    hours = optionalNumber(body.hours, 0, 16, "Sleep hours need to be between 0 and 16.");
  }
  const screensDown = typeof body.screensDown === "boolean" ? body.screensDown : row ? asBool(row.screens_down) : false;
  const lightsLow = typeof body.lightsLow === "boolean" ? body.lightsLow : row ? asBool(row.lights_low) : false;
  const bedtimeKept = typeof body.bedtimeKept === "boolean" ? body.bedtimeKept : row ? asBool(row.bedtime_kept) : false;
  const note = Object.prototype.hasOwnProperty.call(body, "note")
    ? cleanText(body.note, 280)
    : row && typeof row.note === "string"
      ? row.note
      : "";
  await sql(
    `insert into sleep_logs (owner, day, hours, screens_down, lights_low, bedtime_kept, note)
     values ($1, $2, $3, $4, $5, $6, $7)
     on conflict (owner, day) do update set
       hours = excluded.hours,
       screens_down = excluded.screens_down,
       lights_low = excluded.lights_low,
       bedtime_kept = excluded.bedtime_kept,
       note = excluded.note`,
    [owner, day, hours, screensDown, lightsLow, bedtimeKept, note],
  );
}

async function writeJournal(owner: string, day: string, body: Record<string, unknown>) {
  const text = cleanText(body.body, 280);
  await sql(
    `insert into journal (owner, day, body) values ($1, $2, $3)
     on conflict (owner, day) do update set body = excluded.body`,
    [owner, day, text],
  );
}

async function writeMachine(owner: string, body: Record<string, unknown>) {
  const removeId = cleanText(body.removeId, 80);
  if (removeId) {
    await sql("delete from machines where owner = $1 and id = $2", [owner, removeId]);
    return;
  }
  const name = cleanText(body.name, 40);
  if (!name) throw new HttpError(400, "A machine needs a name.");
  const note = cleanText(body.note, 120);
  const countRows = await sql<Row>("select count(*) as n from machines where owner = $1", [owner]);
  const count = Number(countRows[0]?.n ?? 0);
  if (count >= 24) throw new HttpError(400, "That's enough machines for one room.");
  await sql("insert into machines (id, owner, name, note) values ($1, $2, $3, $4)", [
    randomUUID(),
    owner,
    name,
    note,
  ]);
}

async function writeWorkout(owner: string, today: string, body: Record<string, unknown>) {
  const removeId = cleanText(body.removeId, 80);
  if (removeId) {
    await sql("delete from workouts where owner = $1 and id = $2", [owner, removeId]);
    return;
  }
  const label = cleanText(body.label, 80);
  if (!label) throw new HttpError(400, "A workout needs a name.");
  const minutes = cleanInt(body.minutes, 1, 180);
  if (minutes == null) throw new HttpError(400, "Minutes need to be between 1 and 180.");
  const note = cleanText(body.note, 280);
  const workoutDay = isISODate(body.workoutDay) ? body.workoutDay : today;
  if (workoutDay > today) throw new HttpError(400, "That day hasn't happened.");
  await sql(
    "insert into workouts (id, owner, day, label, minutes, note) values ($1, $2, $3, $4, $5, $6)",
    [randomUUID(), owner, workoutDay, label, minutes, note],
  );
}

async function ensureProfile(owner: string) {
  await sql(
    `insert into profiles (
       owner, height_cm, start_weight_kg, start_weight_on, wedding_on, desk_hours
     ) values ($1, $2, $3, $4, $5, $6)
     on conflict (owner) do nothing`,
    [owner, STARTER.heightCm, STARTER.startWeightKg, STARTER.startWeightOn, STARTER.weddingOn, STARTER.deskHours],
  );
}

async function readProfile(owner: string): Promise<Profile> {
  const rows = await sql<Row>("select * from profiles where owner = $1", [owner]);
  const row = rows[0];
  if (!row) throw new HttpError(500, "Profile missing.");
  return {
    preferredName: typeof row.preferred_name === "string" ? row.preferred_name : "",
    heightCm: asNumber(row.height_cm),
    startWeightKg: asNumber(row.start_weight_kg),
    startWeightOn: asDay(row.start_weight_on),
    goalWeightKg: asNumber(row.goal_weight_kg),
    weddingOn: asDay(row.wedding_on),
    deskHours: asNumber(row.desk_hours),
    fuelOn: asBool(row.fuel_on),
    mealsOn: asBool(row.meals_on),
    sleepOn: asBool(row.sleep_on),
    gymOn: asBool(row.gym_on),
  };
}
