"use client";
import { useRef } from "react";
import { addStand, addWater, deleteWaist, deleteWeight, logWaist, logWeight, setMood, setSleep } from "@/lib/actions";
import { formatDay, type Day } from "@/lib/dates";
import { db, type Mood } from "@/lib/db";
import { listEntries, removeEntry, restoreEntry } from "@/lib/entries";
import { vibrate } from "@/lib/haptics";
import { openLog } from "@/lib/log";
import type { StatId } from "@/lib/stats";
import { offerUndo } from "@/lib/undo";
import { Icon } from "../../Icon";
import type { Us } from "../useUs";
import { LOOK } from "./data";

/** Takes one day's number away again, and hands back how to undo that. */
async function takeOut(id: StatId, day: Day): Promise<(() => Promise<unknown>) | null> {
  if (id === "weight") { const kg = (await db.weights.get(day))?.weightKg; await deleteWeight(day); return kg === undefined ? null : () => logWeight(day, kg); }
  if (id === "waist") { const cm = (await db.waists.get(day))?.cm; await deleteWaist(day); return cm === undefined ? null : () => logWaist(day, cm); }
  if (id === "sleep") { const h = (await db.sleep.get(day))?.hours ?? null; await setSleep(day, null); return () => setSleep(day, h); }
  if (id === "mood") { const m = ((await db.moods.get(day))?.mood ?? null) as Mood | null; await setMood(day, null); return () => setMood(day, m); }
  if (id === "water") { const n = (await db.water.get(day))?.count ?? 0; await addWater(day, -n); return () => addWater(day, n); }
  if (id === "stand") { const n = (await db.stands.get(day))?.count ?? 0; await addStand(day, -n); return () => addStand(day, n); }
  if (id === "energy" || id === "drinks") {
    const gone = (await listEntries(id === "energy" ? "energy" : "drink")).filter((e) => e.day === day && (id === "energy" || ["tea", "coffee"].includes(String(e.data.type))));
    for (const e of gone) await removeEntry(e.id);
    return async () => { for (const e of gone) await restoreEntry(e.id); };
  }
  return null;
}

/** Under the chart once a day is picked: put it right in the log, or take it out. What only the watch writes has neither. */
export function Fix({ us, id, day, onGone }: { us: Us; id: StatId; day: Day; onGone: () => void }) {
  const busy = useRef(false);
  const at = LOOK[id].at;
  if (!at) return null;
  return (
    <div className="hh-fix st-paper" data-paper>
      <small className="u-num" style={{ alignSelf: "center", fontWeight: 700, paddingInline: "0.35rem" }}>{formatDay(day, { day: "numeric", month: "short" })}</small>
      <button type="button" data-paper onClick={() => { vibrate("tap"); openLog(at, day); }}><Icon name="pen" className="size-5" />{us.w("fix")}</button>
      {id !== "habits" && (
        <button
          type="button"
          data-paper
          aria-label={`${us.w("fix.out")}: ${formatDay(day, { day: "numeric", month: "long" })}`}
          onClick={() => {
            if (busy.current) return;
            busy.current = true;
            vibrate("off");
            void takeOut(id, day)
              .then((back) => back && offerUndo(us.w(`st.${id}`), async () => void (await back())))
              .finally(() => { busy.current = false; });
            onGone();
          }}
        >
          <Icon name="close" className="size-5" />{us.w("fix.out")}
        </button>
      )}
    </div>
  );
}
