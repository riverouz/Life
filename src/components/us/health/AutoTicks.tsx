"use client";
import { useLiveQuery } from "dexie-react-hooks";
import { useEffect } from "react";
import { settleAuto } from "@/lib/autoRun";
import { addDays } from "@/lib/dates";
import { db } from "@/lib/db";
import { vibrate } from "@/lib/haptics";
import { useSettings, useToday } from "@/lib/hooks";
import { displayName } from "@/lib/i18n";
import { toast } from "@/lib/toast";

/** Watches what is noted, and ticks the habits that asked to be ticked by it. Draws nothing. */
export function AutoTicks() {
  const today = useToday(), lang = useSettings()?.language ?? "en";
  // Anything that could settle one: read here only so that a change wakes this up.
  const seen = useLiveQuery(async () => {
    if (!today) return "";
    const from = addDays(today, -2);
    const prefs = (await db.entries.get("prefs"))?.data.auto;
    if (!prefs || !Object.keys(prefs).length) return "";
    const [w, s, st, sets, watch] = await Promise.all([
      db.water.where("day").aboveOrEqual(from).toArray(), db.sleep.where("day").aboveOrEqual(from).toArray(), db.stands.where("day").aboveOrEqual(from).toArray(),
      db.sets.where("day").aboveOrEqual(from).toArray(), db.meta.where("key").aboveOrEqual(`health:day:${from}`).filter((x) => x.key.startsWith("health:day:")).toArray(),
    ]);
    return JSON.stringify([today, prefs, w.map((x) => [x.day, x.count, x.goal]), s.map((x) => [x.day, x.hours]), st.map((x) => [x.day, x.count]), sets.filter((x) => !x.deleted).map((x) => x.id), watch.map((x) => x.value)]);
  }, [today]);
  useEffect(() => {
    if (!today || !seen) return;
    // A moment later, so a glass tapped by mistake and taken back never ticks anything.
    const id = setTimeout(() => void settleAuto(today).then((list) => {
      const h = list[0];
      if (!h) return;
      vibrate("done");
      toast(h.emoji, `${displayName(h.name, lang)} ✓`);
    }), 900);
    return () => clearTimeout(id);
  }, [seen, today, lang]);
  return null;
}
