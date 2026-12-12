"use client";

import { addDays, weekday } from "@/lib/dates";
import { useCheckins, useDoneDays, useHabits, useSets, useSettings, useToday, useWaists, useWeights } from "@/lib/hooks";
import { weekStartOf, weekStats } from "@/lib/insights";
import { saturdaySentence } from "@/lib/saturday";
import { useI18n } from "@/lib/useI18n";
import { weekGym, workoutDays } from "@/lib/workouts";
import { Card, CardTitle } from "../ui";

function lastCm(rows: { day: string; cm: number }[], from: string, to: string) {
  return rows.filter((row) => row.day >= from && row.day <= to).sort((a, b) => (a.day < b.day ? -1 : 1)).at(-1)?.cm ?? null;
}

/** Saturday morning, looking back at the week that just ended. */
export function SaturdayCard() {
  const { lang, t } = useI18n();
  const today = useToday();
  const settings = useSettings();
  const habits = useHabits();
  const done = useDoneDays();
  const checkins = useCheckins();
  const weights = useWeights();
  const waists = useWaists();
  const sets = useSets();
  if (!today || weekday(today) !== 6 || !settings || !habits || !done || !checkins || !weights || !waists || !sets) return null;

  const start = weekStartOf(today);
  const from = addDays(start, -7);
  const to = addDays(start, -1);
  const prevFrom = addDays(start, -14);
  const prevTo = addDays(start, -8);
  const input = { habits: habits.habits, done, ...checkins, workoutDays: workoutDays(sets), weights: new Map(weights.map((w) => [w.day, w.weightKg])) };
  const week = weekStats(from, to, today, input);
  const before = weekStats(prevFrom, prevTo, today, input);
  const gym = weekGym(to, workoutDays(sets), settings.gymDays || "", settings.workoutGoalDays);
  const weightDelta = week.weightAvg != null && before.weightAvg != null ? week.weightAvg - before.weightAvg : null;
  const waistNow = lastCm(waists, from, to);
  const waistThen = lastCm(waists, prevFrom, prevTo);
  const habitPct = week.habitsPossible ? Math.round((week.habitsDone / week.habitsPossible) * 100) : null;
  const line = saturdaySentence(
    {
      habitPct,
      gymDone: gym.done,
      gymGoal: gym.goal,
      waterHit: week.waterGoalDays,
      weightDelta,
      waistDelta: waistNow != null && waistThen != null ? waistNow - waistThen : null,
    },
    lang,
  );

  return (
    <Card>
      <CardTitle>{t("sat.title")}</CardTitle>
      <p className="text-[1.0625rem] leading-snug font-medium">{line}</p>
    </Card>
  );
}
