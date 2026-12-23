"use client";

import { addDays, daysBetween, formatDay, type Day } from "@/lib/dates";
import { useEntries, useHabits, usePrefs, useSets, useSettings } from "@/lib/hooks";
import { weekStartOf } from "@/lib/insights";
import { fittingsOf } from "@/lib/suit";
import { useI18n } from "@/lib/useI18n";
import { workoutDays } from "@/lib/workouts";
import { useJobs } from "../us/useJobs";

type Tile = { label: string; value: string; tail?: string };

/**
 * What's set on this Plan tab, at a glance: two or three small numbers.
 * Plan sets things up; Today logs; Journey reads. This strip says what Plan has set.
 */
export function PlanSummary({ tab, today }: { tab: "habits" | "gym" | "food" | "calm" | "wedding"; today: Day }) {
  const { t } = useI18n();
  const prefs = usePrefs();
  const settings = useSettings();
  const lists = useHabits();
  const sets = useSets();
  const jobs = useJobs();
  const suit = useEntries("suit");
  if (!settings || !lists) return null;

  let tiles: Tile[] = [];
  if (tab === "habits") {
    tiles = [
      { label: t("plsum.habits"), value: String(lists.habits.length) },
      ...(settings.supplementsEnabled ? [{ label: t("plsum.supps"), value: String(lists.supplements.length) }] : []),
      { label: t("plsum.day"), value: `${prefs.wake}`, tail: `– ${prefs.bedtime}` },
    ];
  } else if (tab === "gym") {
    const ws = weekStartOf(today);
    const days = sets ? [...workoutDays(sets)].filter((d) => d >= ws && d <= addDays(ws, 6)).length : 0;
    tiles = [
      { label: t("plsum.thisWeek"), value: String(days), tail: `/${settings.workoutGoalDays}` },
      { label: t("plsum.gymAt"), value: prefs.gymAt },
    ];
  } else if (tab === "food") {
    tiles = [
      { label: t("mpd.title"), value: prefs.mealsPerDay ? String(prefs.mealsPerDay) : t("mpd.0") },
      { label: t("plsum.caffeine"), value: prefs.caffeineCutoff },
    ];
  } else if (tab === "calm") {
    tiles = [
      { label: t("plsum.bed"), value: prefs.bedtime },
      { label: t("plsum.wind"), value: prefs.windDownMode ? t("plsum.on") : t("plsum.off") },
    ];
  } else {
    const fits = fittingsOf(suit ?? []);
    const next = fits.find((f) => f.day >= today);
    const all = jobs?.all ?? [];
    const left = daysBetween(today, settings.weddingDate);
    tiles = [
      { label: t("plsum.daysLeft"), value: String(Math.max(0, left)) },
      { label: t("ck.title"), value: String(all.filter((j) => j.done).length), tail: `/${all.length}` },
      { label: t(prefs.role === "bride" ? "plsum.nextFitDress" : "plsum.nextFit"), value: next ? formatDay(next.day, { day: "numeric", month: "short" }) : "–" },
    ];
  }

  return (
    <div className="plan-sum" style={{ gridTemplateColumns: `repeat(${tiles.length}, minmax(0, 1fr))` }} role="group" aria-label={t("plsum.aria")}>
      {tiles.map((x) => (
        <div key={x.label} className="plan-sum-tile">
          <p className="figure truncate text-[1.25rem] leading-none font-bold tabular">
            <bdi>{x.value}</bdi>
            {x.tail && <span className="ms-0.5 text-[0.75rem] font-semibold text-ink-3"><bdi>{x.tail}</bdi></span>}
          </p>
          <p className="mt-1.5 truncate text-[0.7188rem] font-semibold text-ink-3">{x.label}</p>
        </div>
      ))}
    </div>
  );
}
