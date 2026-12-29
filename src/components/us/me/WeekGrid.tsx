"use client";
import { useMemo, type CSSProperties } from "react";
import { addDays, formatDay, type Day } from "@/lib/dates";
import { EMPTY_DAYS, useCheckins, useDoneDays, useHabits, usePrefs, useSets, useSettings } from "@/lib/hooks";
import { isDue, scheduleOf } from "@/lib/schedule";
import { dayIsAway } from "@/lib/streaks";
import { weekGrid, type GridRow } from "@/lib/weekGrid";
import { workoutDays } from "@/lib/workouts";
import { Icon, type IconName } from "../../Icon";
import { useUs } from "../useUs";

const ROWS: { id: GridRow; icon: IconName; hue: string }[] = [
  { id: "habits", icon: "check", hue: "var(--p-mine)" }, { id: "water", icon: "drop", hue: "var(--p-water)" }, { id: "sleep", icon: "moon", hue: "var(--p-sleep)" }, { id: "gym", icon: "dumbbell", hue: "var(--p-gym)" },
];

export function useWeek(end: Day | null) {
  const settings = useSettings();
  const lists = useHabits();
  const done = useDoneDays();
  const checkins = useCheckins();
  const sets = useSets();
  const night = usePrefs().goals.sleep;
  return useMemo(() => {
    if (!end || !settings || !lists || !done || !checkins || !sets) return null;
    const habits = (d: Day) => {
      if (dayIsAway(d, settings.awayFrom, settings.awayUntil)) return null;
      const due = lists.habits.filter((h) => h.startDay <= d && isDue(scheduleOf(h), d));
      return due.length ? due.filter((h) => (done.get(h.id) ?? EMPTY_DAYS).has(d)).length / due.length : null;
    };
    return weekGrid(end, { habits, water: checkins.water, sleep: checkins.sleep, gym: workoutDays(sets), night });
  }, [end, settings, lists, done, checkins, sets, night]);
}

/** Seven days across, four things down. Each dot fills as far as that day got, so the week reads in one look. */
export function WeekGrid({ week, today }: { week: ReturnType<typeof useWeek>; today: Day }) {
  const { w } = useUs();
  const name: Record<GridRow, string> = { habits: w("me.habits"), water: w("me.water"), sleep: w("me.sleep"), gym: w("log.workout") };
  // Before the week is read its place is already kept, so nothing below it jumps.
  const days = week?.days ?? Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));
  const of = (r: GridRow) => week?.rows[r] ?? days.map(() => null);
  return (
    <div className="p-grid st-paper" data-paper role="img" aria-label={ROWS.map((r) => `${name[r.id]}: ${of(r.id).filter((v) => v === 1).length}/7`).join(", ")}>
      <span />
      {days.map((d) => <b key={d} data-today={d === today || undefined}>{formatDay(d, { weekday: "narrow" })}</b>)}
      {ROWS.map((r) => [
        <span key={r.id} className="p-ico"><Icon name={r.icon} className="size-6" /></span>,
        ...of(r.id).map((v, i) => <i key={`${r.id}${i}`} style={{ "--hue": r.hue, "--v": v ?? 0 } as CSSProperties} data-full={v === 1 || undefined} />),
      ])}
    </div>
  );
}
