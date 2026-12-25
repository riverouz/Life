"use client";
import { updateSettings } from "@/lib/actions";
import { updatePrefs } from "@/lib/entries";
import { step } from "@/lib/log";
import { GOAL_STEP } from "@/lib/prefs";
import { summarize, type StatId } from "@/lib/stats";
import type { Day } from "@/lib/dates";
import { Num } from "../log/Stepper";
import { Bean } from "../Bean";
import { Pan } from "../parts";
import type { Us } from "../useUs";
import { LOOK, told, useGoals } from "./data";

type Aimed = "steps" | "sleep" | "water" | "weight" | "stand";
const LIMITS: Record<Aimed, { by: number; min: number; max: number }> = { ...GOAL_STEP, water: { by: 1, min: 1, max: 30 }, weight: { by: 0.5, min: 30, max: 250 }, stand: { by: 1, min: 1, max: 24 } };
/** Which numbers have a goal of one's own. */
export const aims = (id: StatId): id is Aimed => id in LIMITS;

const save = (id: Aimed, v: number) => id === "steps" || id === "sleep" ? updatePrefs((p) => ({ goals: { ...p.goals, [id]: v } })) : updateSettings(id === "water" ? { waterGoal: v } : id === "weight" ? { goalWeightKg: v } : { standGoal: v });

/** What a day aims for, set right where it is measured, next to what a usual day looks like. */
export function Aim({ us, id, series, onClose }: { us: Us; id: Aimed; series: ReadonlyMap<Day, number>; onClose: () => void }) {
  const { w, today, myRole } = us, goal = useGoals()[id], lim = LIMITS[id];
  const { avg, noted } = summarize(id, series, today, 30), usual = id !== "weight" && noted >= 5 ? avg : null;
  const last = [...series].sort((a, b) => a[0].localeCompare(b[0])).at(-1)?.[1], now = goal ?? Math.round(last ?? 70);
  const put = (dir: 1 | -1) => { const v = step(now, lim.by, dir, lim.min, lim.max); return v === now ? null : () => void save(id, v); };
  return (
    <Pan title={w("aim")} onClose={onClose}>
      <div className="hh-aim">
        <Num wide icon={LOOK[id].icon} title={w(`st.${id}`)} value={told(id, now)} unit={id === "weight" ? w("kg") : undefined} tone="u-mist" onMinus={put(-1)} onPlus={put(1)} />
        {usual !== null && <p><Bean role={myRole} face="happy" size={56} bust /><span className="u-grow">{w("aim.usual")}</span><b className="u-num" dir="ltr">{told(id, usual, true)}</b></p>}
        <button className="u-btn" onClick={onClose}>{w("done")}</button>
      </div>
    </Pan>
  );
}
