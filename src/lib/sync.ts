import type { SupabaseClient } from "@supabase/supabase-js";
import type { Table } from "dexie";
import {
  db,
  logKey,
  mealKey,
  type Habit,
  type HabitLog,
  type Machine,
  type MealLog,
  type MoodLog,
  type Settings,
  type SleepLog,
  type StandLog,
  type WaistLog,
  type WaterLog,
  type WeightLog,
  type DayNote,
  type Entry,
  type WorkoutSet,
} from "./db";
import { EPOCH } from "./seed";

// Pull, then push. Newest `updatedAt` wins. Tables are pushed in FK order.
// v2 tables (workouts, meals, sleep, mood…) plug in by adding one entry here.

type Row = Record<string, unknown>;
type Local = { updatedAt: string; dirty: 0 | 1 };

interface Spec<T extends Local> {
  remote: string;
  /** The server table may not exist yet (migration not applied): skip it instead of failing the whole sync. */
  optional?: boolean;
  local: Table<T, string>;
  onConflict: string;
  toRemote: (l: T) => Row;
  fromRemote: (r: Row) => Omit<T, "dirty">;
}

const num = (v: unknown) => (v == null ? null : Number(v));

const settingsSpec: Spec<Settings> = {
  remote: "settings",
  local: db.settings,
  onConflict: "user_id",
  toRemote: (s) => ({
    wedding_date: s.weddingDate,
    journey_start: s.journeyStart,
    height_cm: s.heightCm,
    start_weight_kg: s.startWeightKg,
    goal_weight_kg: s.goalWeightKg,
    water_goal: s.waterGoal,
    water_unit: s.waterUnit,
    water_unit_ml: s.waterUnitMl,
    supplements_enabled: s.supplementsEnabled,
    show_mood: s.showMood,
    show_sleep: s.showSleep,
    show_meals: s.showMeals,
    show_notes: s.showNotes !== false,
    reminders_enabled: s.remindersEnabled !== false,
    workout_goal_days: s.workoutGoalDays >= 1 && s.workoutGoalDays <= 7 ? s.workoutGoalDays : 3,
    gym_days: typeof s.gymDays === "string" ? [...new Set(s.gymDays)].filter((d) => d >= "0" && d <= "6").sort().join("") : "",
    show_waist: s.showWaist !== false,
    stand_every_min: s.standEveryMin === 45 || s.standEveryMin === 60 || s.standEveryMin === 90 ? s.standEveryMin : 0,
    away_from: s.awayFrom,
    away_until: s.awayUntil,
    show_stands: s.showStands !== false,
    stand_goal: s.standGoal >= 1 && s.standGoal <= 30 ? s.standGoal : 8,
    timezone: s.timezone,
    language: s.language === "ar" ? "ar" : "en",
    updated_at: s.updatedAt,
  }),
  fromRemote: (r) => ({
    id: "me",
    weddingDate: r.wedding_date as string,
    journeyStart: (r.journey_start as string) ?? (r.wedding_date as string),
    heightCm: Number(r.height_cm),
    startWeightKg: Number(r.start_weight_kg),
    goalWeightKg: num(r.goal_weight_kg),
    waterGoal: Number(r.water_goal),
    waterUnit: r.water_unit as Settings["waterUnit"],
    waterUnitMl: Number(r.water_unit_ml),
    supplementsEnabled: Boolean(r.supplements_enabled),
    showMood: r.show_mood !== false,
    showSleep: r.show_sleep !== false,
    showMeals: r.show_meals !== false,
    showNotes: r.show_notes !== false,
    remindersEnabled: r.reminders_enabled == null ? true : Boolean(r.reminders_enabled),
    workoutGoalDays: Number(r.workout_goal_days) >= 1 && Number(r.workout_goal_days) <= 7 ? Number(r.workout_goal_days) : 3,
    gymDays: typeof r.gym_days === "string" ? [...new Set(r.gym_days)].filter((d) => d >= "0" && d <= "6").sort().join("") : "",
    showWaist: r.show_waist !== false,
    standEveryMin: [45, 60, 90].includes(Number(r.stand_every_min)) ? Number(r.stand_every_min) : 0,
    awayFrom: (r.away_from as string) || null,
    awayUntil: (r.away_until as string) || null,
    showStands: r.show_stands !== false,
    standGoal: Number(r.stand_goal) >= 1 && Number(r.stand_goal) <= 30 ? Number(r.stand_goal) : 8,
    timezone: r.timezone as string,
    language: r.language === "ar" ? "ar" : "en",
    updatedAt: r.updated_at as string,
  }),
};

const habitsSpec: Spec<Habit> = {
  remote: "habits",
  local: db.habits,
  onConflict: "user_id,id",
  toRemote: (h) => ({
    id: h.id,
    name: h.name,
    emoji: h.emoji,
    kind: h.kind,
    sort_order: h.sortOrder,
    start_day: h.startDay,
    archived: h.archived,
    remind_at: h.remindAt ?? null,
    frequency: h.frequency ?? "daily",
    every_n: h.everyN ?? 1,
    days: h.days ?? "0123456",
    updated_at: h.updatedAt,
  }),
  fromRemote: (r) => ({
    id: r.id as string,
    name: r.name as string,
    emoji: r.emoji as string,
    kind: r.kind as Habit["kind"],
    sortOrder: Number(r.sort_order),
    startDay: r.start_day as string,
    archived: Boolean(r.archived),
    remindAt: typeof r.remind_at === "string" ? r.remind_at : null,
    frequency: r.frequency === "interval" || r.frequency === "days" ? r.frequency : "daily",
    everyN: Number(r.every_n) || 1,
    days: typeof r.days === "string" ? r.days : "0123456",
    updatedAt: r.updated_at as string,
  }),
};

const habitLogsSpec: Spec<HabitLog> = {
  remote: "habit_logs",
  local: db.habitLogs,
  onConflict: "user_id,habit_id,day",
  toRemote: (l) => ({ habit_id: l.habitId, day: l.day, done: l.done, updated_at: l.updatedAt }),
  fromRemote: (r) => ({
    key: logKey(r.habit_id as string, r.day as string),
    habitId: r.habit_id as string,
    day: r.day as string,
    done: Boolean(r.done),
    updatedAt: r.updated_at as string,
  }),
};

const standsSpec: Spec<StandLog> = {
  remote: "stand_logs",
  local: db.stands,
  onConflict: "user_id,day",
  toRemote: (s) => ({ day: s.day, count: s.count, goal: s.goal, updated_at: s.updatedAt }),
  fromRemote: (r) => ({
    day: r.day as string,
    count: Number(r.count),
    goal: Number(r.goal) || 8,
    updatedAt: r.updated_at as string,
  }),
};

const waterSpec: Spec<WaterLog> = {
  remote: "water_logs",
  local: db.water,
  onConflict: "user_id,day",
  toRemote: (w) => ({ day: w.day, count: w.count, goal: w.goal, updated_at: w.updatedAt }),
  fromRemote: (r) => ({
    day: r.day as string,
    count: Number(r.count),
    goal: Number(r.goal),
    updatedAt: r.updated_at as string,
  }),
};

const waistsSpec: Spec<WaistLog> = {
  remote: "waist_logs",
  local: db.waists,
  onConflict: "user_id,day",
  toRemote: (w) => ({ day: w.day, cm: w.cm, deleted: w.deleted, updated_at: w.updatedAt }),
  fromRemote: (r) => ({
    day: r.day as string,
    cm: Number(r.cm),
    deleted: Boolean(r.deleted),
    updatedAt: r.updated_at as string,
  }),
};

const weightsSpec: Spec<WeightLog> = {
  remote: "weight_logs",
  local: db.weights,
  onConflict: "user_id,day",
  toRemote: (w) => ({ day: w.day, weight_kg: w.weightKg, deleted: w.deleted, updated_at: w.updatedAt }),
  fromRemote: (r) => ({
    day: r.day as string,
    weightKg: Number(r.weight_kg),
    deleted: Boolean(r.deleted),
    updatedAt: r.updated_at as string,
  }),
};

const moodsSpec: Spec<MoodLog> = {
  remote: "mood_logs",
  local: db.moods,
  onConflict: "user_id,day",
  toRemote: (m) => ({ day: m.day, mood: m.mood, updated_at: m.updatedAt }),
  fromRemote: (r) => ({ day: r.day as string, mood: num(r.mood) as MoodLog["mood"], updatedAt: r.updated_at as string }),
};

const mealsSpec: Spec<MealLog> = {
  remote: "meal_logs",
  local: db.meals,
  onConflict: "user_id,day,slot",
  toRemote: (m) => ({ day: m.day, slot: m.slot, quality: m.quality, updated_at: m.updatedAt }),
  fromRemote: (r) => ({
    key: mealKey(r.day as string, r.slot as MealLog["slot"]),
    day: r.day as string,
    slot: r.slot as MealLog["slot"],
    quality: (r.quality as MealLog["quality"]) ?? null,
    updatedAt: r.updated_at as string,
  }),
};

const sleepSpec: Spec<SleepLog> = {
  remote: "sleep_logs",
  local: db.sleep,
  onConflict: "user_id,day",
  toRemote: (s) => ({ day: s.day, hours: s.hours, updated_at: s.updatedAt }),
  fromRemote: (r) => ({ day: r.day as string, hours: num(r.hours), updatedAt: r.updated_at as string }),
};

const machinesSpec: Spec<Machine> = {
  remote: "machines",
  local: db.machines,
  onConflict: "user_id,id",
  toRemote: (m) => ({
    id: m.id,
    name: m.name,
    emoji: m.emoji,
    kind: m.kind,
    sort_order: m.sortOrder,
    archived: m.archived,
    updated_at: m.updatedAt,
  }),
  fromRemote: (r) => ({
    id: r.id as string,
    name: r.name as string,
    emoji: r.emoji as string,
    kind: r.kind as Machine["kind"],
    sortOrder: Number(r.sort_order),
    archived: Boolean(r.archived),
    updatedAt: r.updated_at as string,
  }),
};

const setsSpec: Spec<WorkoutSet> = {
  remote: "workout_sets",
  local: db.sets,
  onConflict: "user_id,id",
  toRemote: (s) => ({
    id: s.id,
    day: s.day,
    machine_id: s.machineId,
    at: s.at,
    reps: s.reps,
    weight_kg: s.weightKg,
    minutes: s.minutes,
    deleted: s.deleted,
    updated_at: s.updatedAt,
  }),
  fromRemote: (r) => ({
    id: r.id as string,
    day: r.day as string,
    machineId: r.machine_id as string,
    at: r.at as string,
    reps: num(r.reps),
    weightKg: num(r.weight_kg),
    minutes: num(r.minutes),
    deleted: Boolean(r.deleted),
    updatedAt: r.updated_at as string,
  }),
};

const notesSpec: Spec<DayNote> = {
  remote: "day_notes",
  local: db.notes,
  onConflict: "user_id,day",
  toRemote: (n) => ({ day: n.day, body: n.body, updated_at: n.updatedAt }),
  fromRemote: (r) => ({
    day: r.day as string,
    body: String(r.body ?? "").slice(0, 280),
    updatedAt: r.updated_at as string,
  }),
};

const entriesSpec: Spec<Entry> = {
  remote: "entries",
  optional: true,
  local: db.entries,
  onConflict: "user_id,id",
  toRemote: (e) => ({ id: e.id, kind: e.kind, day: e.day, data: e.data, deleted: e.deleted, updated_at: e.updatedAt }),
  fromRemote: (r) => ({
    id: r.id as string,
    kind: r.kind as string,
    day: (r.day as string | null) ?? null,
    data: (r.data && typeof r.data === "object" ? r.data : {}) as Record<string, unknown>,
    deleted: Boolean(r.deleted),
    updatedAt: r.updated_at as string,
  }),
};

// Order matters: parents before children (habits → habit_logs, machines → workout_sets).
export const SPECS = [
  settingsSpec,
  habitsSpec,
  habitLogsSpec,
  waterSpec,
  weightsSpec,
  waistsSpec,
  moodsSpec,
  mealsSpec,
  sleepSpec,
  machinesSpec,
  setsSpec,
  notesSpec,
  standsSpec,
  entriesSpec,
] as unknown as Spec<Local>[];

const PAGE = 1000;
const cursorKey = (t: string) => `cursor:${t}`;

/** PostgREST says PGRST205 (or Postgres 42P01) when a table isn't there. */
function isMissingTable(e: unknown) {
  const code = (e as { code?: string } | null)?.code;
  return code === "PGRST205" || code === "42P01";
}

/** The server read the row and won't take it (a check, a type, a length): sending it again changes nothing. */
function isRefusal(e: unknown) {
  return /^2[23]/.test((e as { code?: string } | null)?.code ?? "");
}

/** Rows the server refused, by table and key, with their stamp. Kept on the phone and tried again after an edit or a restart. */
const refused = new Map<string, string>();

/** Tables the server doesn't have yet, from the last sync (the entries update not applied). */
let missingNow = new Set<string>();

/** Remote wins unless this device has a newer finite unpushed edit. */
export function remoteWins(mine: { dirty: 0 | 1; updatedAt: string } | undefined, incomingUpdatedAt: string): boolean {
  if (!mine || !mine.dirty) return true;
  const mineMs = Date.parse(mine.updatedAt);
  if (!Number.isFinite(mineMs)) return true;
  const incMs = Date.parse(incomingUpdatedAt);
  if (!Number.isFinite(incMs)) return false;
  return mineMs <= incMs;
}

async function applyRemote<T extends Local>(spec: Spec<T>, data: Row[]) {
  await db.transaction("rw", spec.local, async () => {
    for (const row of data) {
      const incoming = spec.fromRemote(row);
      const key = spec.local.schema.primKey.keyPath as string;
      const mine = await spec.local.get((incoming as Row)[key] as string);
      // Remote wins unless this device has a newer unpushed edit.
      if (remoteWins(mine, incoming.updatedAt)) {
        await spec.local.put({ ...incoming, dirty: 0 } as T);
      }
    }
  });
}

/**
 * Every row stamped exactly `ts`. A pull page can end in the middle of a shared
 * timestamp (Postgres stores microseconds; the JSON stamp is often milliseconds),
 * and `.gt(cursor)` would then skip the rest forever.
 */
async function pullTies<T extends Local>(sb: SupabaseClient, spec: Spec<T>, ts: string) {
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await sb.from(spec.remote).select("*").eq("server_updated_at", ts).order("server_updated_at", { ascending: true }).range(from, from + PAGE - 1);
    if (error) {
      if (spec.optional && isMissingTable(error)) {
        missingNow.add(spec.remote);
        return;
      }
      throw error;
    }
    if (!data.length) return;
    await applyRemote(spec, data);
    if (data.length < PAGE) return;
  }
}

const tieKey = (t: string) => `tie:${t}`;

async function pull<T extends Local>(sb: SupabaseClient, spec: Spec<T>) {
  let cursor = (await db.meta.get(cursorKey(spec.remote)))?.value ?? "1970-01-01T00:00:00Z";
  // Only check shared timestamps if a previous pull actually ended on a full page (or an unknown legacy cursor exists without tie marker cleared).
  if (cursor !== "1970-01-01T00:00:00Z" && (await db.meta.get(tieKey(spec.remote)))?.value !== "0") {
    await pullTies(sb, spec, cursor);
    await db.meta.put({ key: tieKey(spec.remote), value: "0" });
  }
  for (;;) {
    const { data, error } = await sb
      .from(spec.remote)
      .select("*")
      .gt("server_updated_at", cursor)
      .order("server_updated_at", { ascending: true })
      .limit(PAGE);
    if (error) {
      if (spec.optional && isMissingTable(error)) {
        missingNow.add(spec.remote);
        return;
      }
      throw error;
    }
    if (!data.length) return;

    await applyRemote(spec, data);
    cursor = data[data.length - 1].server_updated_at as string;
    // The page was full, so more rows may share this last timestamp.
    if (data.length === PAGE) {
      await db.meta.put({ key: tieKey(spec.remote), value: "1" });
      await pullTies(sb, spec, cursor);
      await db.meta.put({ key: tieKey(spec.remote), value: "0" });
    }
    await db.meta.put({ key: cursorKey(spec.remote), value: cursor });
    if (data.length < PAGE) return;
  }
}

async function runPool<T>(items: readonly T[], limit: number, fn: (item: T) => Promise<void>): Promise<void> {
  let i = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (i < items.length) {
      const idx = i++;
      await fn(items[idx]);
    }
  });
  await Promise.all(workers);
}

async function push<T extends Local>(sb: SupabaseClient, spec: Spec<T>) {
  const keyPath = spec.local.schema.primKey.keyPath as string;
  const keyOf = (r: T) => (r as unknown as Row)[keyPath] as string;

  /** Uploads a batch; one bad row is narrowed down and left behind instead of holding up the rest. */
  const send = async (batch: T[]): Promise<void> => {
    const { error } = await sb.from(spec.remote).upsert(batch.map(spec.toRemote), { onConflict: spec.onConflict });
    if (error) {
      if (!isRefusal(error)) throw error;
      if (batch.length === 1) {
        refused.set(`${spec.remote}|${keyOf(batch[0])}`, batch[0].updatedAt);
        console.error(`${spec.remote}: ${error.message}`);
        return;
      }
      const half = batch.length >> 1;
      await send(batch.slice(0, half));
      return send(batch.slice(half));
    }
    await db.transaction("rw", spec.local, async () => {
      for (const sent of batch) {
        refused.delete(`${spec.remote}|${keyOf(sent)}`);
        const now = await spec.local.get(keyOf(sent));
        // Only clear the flag if nothing changed while we were uploading.
        if (now && now.updatedAt === sent.updatedAt) await spec.local.update(keyOf(sent), { dirty: 0 } as never);
      }
    });
  };

  const rows = (await spec.local.where("dirty").equals(1).toArray()).filter((r) => refused.get(`${spec.remote}|${keyOf(r)}`) !== r.updatedAt);
  try {
    for (let i = 0; i < rows.length; i += PAGE) await send(rows.slice(i, i + PAGE));
  } catch (error) {
    if (!spec.optional || !isMissingTable(error)) throw error;
    missingNow.add(spec.remote);
  }
}

/**
 * A phone that was used before it signed in to an account that already has a book: the account's
 * settings win (all but the language picked here), and starter habits nobody touched stay out of it.
 */
async function joinBook(sb: SupabaseClient) {
  const { data, error } = await sb.from("settings").select("*").gt("server_updated_at", "1970-01-01T00:00:00Z").order("server_updated_at", { ascending: true }).limit(1);
  if (error) throw error;
  if (!data.length) return;
  await db.transaction("rw", db.settings, db.habits, db.habitLogs, async () => {
    const mine = await db.settings.get("me");
    const theirs = settingsSpec.fromRemote(data[0]);
    const language = mine && mine.updatedAt !== EPOCH ? mine.language : theirs.language;
    const changed = language !== theirs.language;
    await db.settings.put({ ...theirs, language, ...(changed ? { updatedAt: new Date().toISOString(), dirty: 1 as const } : { dirty: 0 as const }) });
    const used = new Set((await db.habitLogs.toArray()).map((l) => l.habitId));
    await db.habits.filter((h) => h.updatedAt === EPOCH && h.dirty === 1 && !used.has(h.id)).delete();
  });
}

const PARENT_REMOTES = new Set(["settings", "habits", "machines"]);
/** One full sync. Pulls in parallel (capped at 4), pushes parents then children in parallel. */
export async function syncOnce(sb: SupabaseClient): Promise<{ missing: string[]; refused: number }> {
  missingNow = new Set();
  if (!(await db.meta.get(cursorKey("settings"))) && !(await db.meta.get("joined"))) {
    await joinBook(sb);
    await db.meta.put({ key: "joined", value: "1" });
  }
  await runPool(SPECS, 4, (spec) => pull(sb, spec));
  const parents = SPECS.filter((s) => PARENT_REMOTES.has(s.remote));
  const children = SPECS.filter((s) => !PARENT_REMOTES.has(s.remote));
  await runPool(parents, 3, (spec) => push(sb, spec));
  await runPool(children, 4, (spec) => push(sb, spec));
  return { missing: [...missingNow], refused: refused.size };
}

/** Forget pull cursors (e.g. a different account signed in) so the next sync pulls everything. */
export async function resetCursors() {
  refused.clear();
  await Promise.all([
    db.meta.where("key").startsWith("cursor:").delete(),
    db.meta.where("key").startsWith("tie:").delete(),
    db.meta.delete("joined"),
  ]);
}

export async function pendingCount(): Promise<number> {
  const counts = await Promise.all(SPECS.map((s) => s.local.where("dirty").equals(1).count()));
  return counts.reduce((a, b) => a + b, 0);
}
