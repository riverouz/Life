"use client";
import type { Day } from "@/lib/dates";
import { addDays, daysBetween } from "@/lib/dates";
import { jobName } from "@/lib/duo/jobs";
import { useHabits, usePrefs, useSets, useSettings } from "@/lib/hooks";
import type { Key } from "@/lib/i18n";
import { weekStartOf } from "@/lib/insights";
import { useI18n } from "@/lib/useI18n";
import { workoutDays } from "@/lib/workouts";
import { Icon, type IconName } from "../Icon";
import { useJobs } from "../us/useJobs";

type Area = "habits" | "gym" | "food" | "calm" | "wedding";

/** The five things there are to set up, each saying where it stands. The wedding is the big one. */
export function PlanHub({ today, open }: { today: Day; open: (a: Area) => void }) {
  const { t, lang } = useI18n();
  const prefs = usePrefs();
  const settings = useSettings();
  const lists = useHabits();
  const sets = useSets();
  const list = useJobs();
  if (!settings || !lists || !list) return null;
  const done = list.all.filter((j) => j.done).length;
  const next = list.mine.find((j) => !j.done) ?? list.all.find((j) => !j.done);
  const ws = weekStartOf(today);
  const gym = sets ? [...workoutDays(sets)].filter((d) => d >= ws && d <= addDays(ws, 6)).length : 0;
  const late = next ? daysBetween(next.day, today) > 0 : false;
  const tile = (a: Area, icon: IconName, tone: string, big: string, small: string) => (
    <button key={a} className={`u-tile ${tone}`} onClick={() => open(a)}>
      <span className="p-disc"><Icon name={icon} className="size-7" /></span>
      <h2 className="u-h2">{t(`pTab.${a}` as Key)}</h2>
      <small><b className="u-num" dir="ltr">{big}</b> {small}</small>
    </button>
  );
  return (
    <div className="u p-hub">
      <button className="u-tile u-coral p-wed" onClick={() => open("wedding")}>
        <span className="p-title"><h2 className="u-h">{t("pTab.wedding")}</h2><b className="u-num" dir="ltr">{done} / {list.all.length}</b></span>
        <span className="p-line" aria-hidden><i style={{ width: `${(100 * done) / Math.max(1, list.all.length)}%` }} /></span>
        {next && <p data-late={late || undefined}><bdi>{jobName(next, lang)}</bdi></p>}
      </button>
      {tile("habits", "check", prefs.role === "bride" ? "u-sun" : "u-blue", String(lists.habits.length), t("plsum.habits"))}
      {tile("gym", "dumbbell", "u-skybg", `${gym} / ${settings.workoutGoalDays}`, t("hub.week"))}
      {tile("food", "fork", prefs.role === "bride" ? "u-blue" : "u-sun", prefs.mealsPerDay ? String(prefs.mealsPerDay) : "", prefs.mealsPerDay ? t("hub.meals") : t("mpd.0"))}
      {tile("calm", "leaf", "p-green", prefs.bedtime, t("plsum.bed"))}
    </div>
  );
}
