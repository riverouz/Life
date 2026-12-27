import { addStand, addWater, deleteWaist, deleteWeight, logWaist, logWeight, setMood, setSleep } from "./actions";
import type { Day } from "./dates";
import { db, type MealSlot as CoreMealSlot } from "./db";
import { mealNow } from "./duo/rules";
import type { Role } from "./duo/types";
import { putEntry, removeEntry } from "./entries";
import { emitInput } from "./inputReaction";
import { JOURNAL_KIND, JOURNAL_MAX, journalId } from "./journal";
import { getSnackMeta, mealNameId, setMealName, setSnackMeta } from "./meals";
import type { ParsedAction } from "./quickParse";
import { NAP_KIND } from "./routines";
import { putTask } from "./tasks";
import { offerUndo } from "./undo";

const MOOD_FACES = ["cry", "sad", "calm", "happy", "laugh"] as const;

export type ApplyQuickOpts = {
  day: Day;
  hour?: number | null;
  role?: Role;
  emit?: boolean;
};

/**
 * Applies any parsed Quick-Log actions atomically for `opts.day`, snapshots prior
 * values for a single full batch Undo, and optionally emits Pea reactions.
 */
export async function applyQuickActions(actions: readonly ParsedAction[], opts: ApplyQuickOpts): Promise<number> {
  if (!actions.length) return 0;
  const { day, role, emit = false } = opts;

  const [prevWaterRow, prevWeightRow, prevWaistRow, prevSleepRow, prevMoodRow, prevEnergy, prevNap, prevSnack, prevStandRow, prevJournal] = await Promise.all([
    db.water.get(day),
    db.weights.get(day),
    db.waists.get(day),
    db.sleep.get(day),
    db.moods.get(day),
    db.entries.get(`energy-${day}`),
    db.entries.get(`nap-${day}`),
    getSnackMeta(day),
    db.stands.get(day),
    db.entries.get(journalId(day)),
  ]);
  const prevWater = prevWaterRow?.count ?? 0;
  const prevWeight = prevWeightRow && !prevWeightRow.deleted ? prevWeightRow.weightKg : null;
  const prevWaist = prevWaistRow && !prevWaistRow.deleted ? prevWaistRow.cm : null;
  const prevSleep = prevSleepRow?.hours ?? null;
  const prevMood = prevMoodRow?.mood ?? null;
  const prevStand = prevStandRow?.count ?? 0;
  const prevMeals = new Map<CoreMealSlot, string | null>();
  const createdIds: string[] = [];
  const touched = new Set<ParsedAction["kind"]>();

  const defaultSlot = mealNow(day, opts.hour ?? 12).slot;

  for (const a of actions) {
    touched.add(a.kind);
    if (a.kind === "water") {
      await addWater(day, a.glasses);
      if (emit) emitInput("water", { day, role });
    } else if (a.kind === "tea") {
      for (let i = 0; i < a.count; i++) {
        const e = await putEntry({ kind: "drink", day, data: { type: "tea" } });
        createdIds.push(e.id);
      }
      if (emit) emitInput("drink", { day, role });
    } else if (a.kind === "coffee") {
      for (let i = 0; i < a.count; i++) {
        const e = await putEntry({ kind: "drink", day, data: { type: "coffee" } });
        createdIds.push(e.id);
      }
      if (emit) emitInput("drink", { day, role });
    } else if (a.kind === "nap") {
      await putEntry({ id: `nap-${day}`, kind: NAP_KIND, day, data: { minutes: a.minutes } });
      if (emit) emitInput("nap", { day, role });
    } else if (a.kind === "calm") {
      const e = await putEntry({ kind: "calm", day, data: { minutes: a.minutes } });
      createdIds.push(e.id);
      if (emit) emitInput("sleep", { day, role });
    } else if (a.kind === "meal") {
      const slot = a.slot ?? defaultSlot;
      if (slot === "snack") {
        await setSnackMeta(day, { name: a.dish });
      } else {
        if (!prevMeals.has(slot)) {
          const existing = await db.entries.get(mealNameId(day, slot));
          prevMeals.set(slot, existing && !existing.deleted && typeof existing.data.name === "string" ? existing.data.name : null);
        }
        await setMealName(day, slot, a.dish);
      }
      if (emit) emitInput("meal", { day, role });
    } else if (a.kind === "task") {
      const e = await putTask({ title: a.title, day, emoji: "☑️", time: null });
      createdIds.push(e.id);
      if (emit) emitInput("habit", { day, role });
    } else if (a.kind === "journal") {
      const existing = await db.entries.get(journalId(day));
      const base = existing && !existing.deleted && typeof existing.data.text === "string" ? existing.data.text.trim() : "";
      const nextText = (base ? `${base}\n${a.text}` : a.text).slice(0, JOURNAL_MAX);
      await putEntry({ id: journalId(day), kind: JOURNAL_KIND, day, data: { ...(existing?.data ?? {}), text: nextText } });
      if (emit) emitInput("mood", { day, role });
    } else if (a.kind === "stand") {
      await addStand(day, a.count);
      if (emit) emitInput("habit", { day, role });
    } else if (a.kind === "weight") {
      await logWeight(day, a.kg);
      if (emit) emitInput("weight", { day, role });
    } else if (a.kind === "sleep") {
      await setSleep(day, a.hours);
      if (emit) emitInput("sleep", { day, role });
    } else if (a.kind === "waist") {
      await logWaist(day, a.cm);
      if (emit) emitInput("weight", { day, role });
    } else if (a.kind === "mood") {
      await setMood(day, a.level);
      if (emit) emitInput("mood", { day, role, face: MOOD_FACES[a.level - 1] });
    } else if (a.kind === "energy") {
      await putEntry({ id: `energy-${day}`, kind: "energy", day, data: { level: a.level } });
      if (emit) emitInput("energy", { day, role });
    }
  }

  offerUndo("", async () => {
    if (touched.has("water")) {
      const now = (await db.water.get(day))?.count ?? 0;
      await addWater(day, prevWater - now);
    }
    if (touched.has("stand")) {
      const now = (await db.stands.get(day))?.count ?? 0;
      await addStand(day, prevStand - now);
    }
    if (touched.has("journal")) {
      if (prevJournal && !prevJournal.deleted) await putEntry({ id: prevJournal.id, kind: JOURNAL_KIND, day, data: prevJournal.data });
      else await removeEntry(journalId(day));
    }
    if (touched.has("weight")) await (prevWeight == null ? deleteWeight(day) : logWeight(day, prevWeight));
    if (touched.has("waist")) await (prevWaist == null ? deleteWaist(day) : logWaist(day, prevWaist));
    if (touched.has("sleep")) await setSleep(day, prevSleep);
    if (touched.has("mood")) await setMood(day, prevMood);
    if (touched.has("energy")) {
      if (prevEnergy && !prevEnergy.deleted) await putEntry({ id: prevEnergy.id, kind: "energy", day, data: prevEnergy.data });
      else await removeEntry(`energy-${day}`);
    }
    if (touched.has("nap")) {
      if (prevNap && !prevNap.deleted) await putEntry({ id: prevNap.id, kind: NAP_KIND, day, data: prevNap.data });
      else await removeEntry(`nap-${day}`);
    }
    if (touched.has("meal")) {
      for (const [slot, name] of prevMeals.entries()) await setMealName(day, slot, name);
      if (actions.some((a) => a.kind === "meal" && (a.slot ?? defaultSlot) === "snack")) {
        await setSnackMeta(day, { name: prevSnack.name });
      }
    }
    for (const id of createdIds) await removeEntry(id);
  });

  return actions.length;
}
