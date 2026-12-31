"use client";

import { useState } from "react";
import type { Habit } from "@/lib/db";
import { addDays, formatDay, monthStart, type Day } from "@/lib/dates";
import { EMPTY_DAYS, useCheckins, usePrefs, useDoneDays, useHabits, useEntries, useMachines, useSets, useSettings, useToday, useWeights } from "@/lib/hooks";
import { moodByHabit, moodLabel } from "@/lib/insights";
import { isDue, scheduleOf } from "@/lib/schedule";
import { displayName } from "@/lib/i18n";
import { dayIsAway, reachedMilestones } from "@/lib/streaks";
import { useI18n } from "@/lib/useI18n";
import { workoutDays } from "@/lib/workouts";
import { show } from "@/lib/duo/overlay";
import { vibrate } from "@/lib/haptics";
import { Card, CardTitle, Skeleton } from "../ui";
import { weekShare } from "@/lib/weekGrid";
import { statsOf } from "../us/health/data";
import { Nights } from "../us/me/Nights";
import { Bean, BeanShape } from "../us/Bean";
import { Way } from "../us/me/Way";
import { PageTop, Tabs } from "../us/me/Page";
import { Road } from "../us/me/Road";
import { WeekCard } from "../us/me/WeekCard";
import { useWeek } from "../us/me/WeekGrid";
import { MonthTab } from "./MonthTab";
import { MoodHabitsCard, type HeatLevel } from "./MoodHabitsCard";
import { WeeklyReport } from "../care/WeeklyReport";
import { DrinksCard, MindCard } from "../care/Cards";
import { MonthTell } from "../us/story/Month";
import { useUs } from "../us/useUs";
import { MonthAgoCard } from "../today/MonthAgo";
import { BodyPanel } from "../weight/WeightScreen";
import { Nest, YearCard } from "./Nest";
import { useSegDir, useSegment } from "../Segments";
import { Safe } from "../Safe";
import { ToolList } from "../ToolList";
import { JournalPanel } from "./JournalPanel";
import { journalLines } from "@/lib/journal";
import { computeJourneySummary } from "@/lib/journeySummary";
import { pace } from "@/lib/pace";
import { withAverage } from "@/lib/weightTrend";

const HIST_TABS = ["week", "month", "reports", "body", "badges"] as const;

/** Workouts aren't a daily habit, but "did I move today?" still belongs in the mood comparison. */
const WORKOUT_ID = "__workout";

function workoutHabit(firstDay: Day): Habit {
  return { id: WORKOUT_ID, name: "Workout", emoji: "🏋️", kind: "habit", sortOrder: 0, startDay: firstDay, archived: false, updatedAt: "", dirty: 0 };
}

function level(frac: number): HeatLevel {
  if (frac <= 0) return 0;
  if (frac < 0.34) return 1;
  if (frac < 0.67) return 2;
  if (frac < 1) return 3;
  return 4;
}

/** Everything that looks back, in one place: the week, the month, the body and the badges. */
export function JourneyScreen() {
  const us = useUs();
  const { lang, t } = useI18n();
  const ar = lang === "ar";
  const today = useToday();
  const settings = useSettings();
  const lists = useHabits();
  const doneDays = useDoneDays();
  const checkins = useCheckins();
  const sets = useSets();
  const machines = useMachines();
  const weightLogs = useWeights();
  const journal = useEntries("journal");
  const [month, setMonth] = useState<Day | null>(null);
  const [tab, setTab] = useSegment("journey", "week", HIST_TABS);
  const segDir = useSegDir(tab, HIST_TABS);
  const grid = useWeek(today);
  const role = usePrefs().role;
  const pct = grid && today ? weekShare(grid, today) : null;

  if (!today || !settings || !lists || !doneDays || !checkins || !sets || !machines || !weightLogs) {
    return (
      <div className="space-y-4 pt-6" aria-busy>
        <Skeleton className="h-12 w-1/2" />
        <Skeleton className="h-96" />
      </div>
    );
  }

  const tracked: Habit[] = [...lists.habits, ...(settings.supplementsEnabled ? lists.supplements : [])];
  const daysFor = (id: string) => doneDays.get(id) ?? EMPTY_DAYS;
  const away = (day: Day) => dayIsAway(day, settings.awayFrom, settings.awayUntil);

  // Insights always look at all habits, whatever the calendar filter says.
  const allInfo = (day: Day) => {
    if (away(day)) return { eligible: 0, done: 0 };
    const eligible = lists.habits.filter((h) => isDue(scheduleOf(h), day));
    return { eligible: eligible.length, done: eligible.filter((h) => daysFor(h.id).has(day)).length };
  };
  const allLevelOf = (day: Day): HeatLevel | null => {
    const { eligible, done } = allInfo(day);
    return eligible ? level(done / eligible) : null;
  };
  const wDays = workoutDays(sets);
  const bestCurrentStreak = tracked.reduce((best, h) => Math.max(best, statsOf(h, daysFor(h.id), today, settings).current), 0);
  const summary = computeJourneySummary({
    today,
    habits: lists.habits,
    doneFor: daysFor,
    isAway: away,
    workoutDays: wDays,
    weights: weightLogs,
    bestCurrentStreak,
  });
  const describeDay = (day: Day, { withHabits = true, withWorkout = true } = {}) => {
    const parts: string[] = [];
    const m = checkins.moods.get(day);
    if (m != null) parts.push(t("hd.mood", { v: moodLabel(m, lang) }));
    const { eligible, done } = allInfo(day);
    if (eligible && withHabits) parts.push(t("hd.habits", { n: done, of: eligible }));
    const sl = checkins.sleep.get(day);
    if (sl != null) parts.push(t("hd.slept", { n: sl }));
    const meals = checkins.meals.filter((x) => x.day === day);
    if (meals.length) parts.push(t("hd.meals", { n: meals.filter((x) => x.quality === "healthy").length, of: meals.length }));
    if (withWorkout && wDays.has(day)) parts.push(t("hd.worked"));
    return parts.join(" · ") || t("hd.nothing");
  };

  const weightPoints = withAverage(weightLogs);
  const chartFrom = [addDays(today, -29), settings.journeyStart].sort()[1];
  const firstWorkout = [...wDays].sort()[0];
  const lifts = firstWorkout
    ? moodByHabit([...lists.habits, workoutHabit(firstWorkout)], new Map([...doneDays, [WORKOUT_ID, wDays]]), checkins.moods, today)
    : moodByHabit(lists.habits, doneDays, checkins.moods, today);
  const journalCount = journal ? journalLines(journal, new Map()).length : 0;

  return (
    <div className="stage space-y-4 p-page">
      <PageTop title={t("nav.journey")} />
      <Tabs value={tab} onChange={setTab} items={[{ id: "week", label: t("histTab.week") }, { id: "month", label: t("histTab.month") }, { id: "body", label: t("jTab.body") }, { id: "reports", label: t("histTab.reports") }, { id: "badges", label: t("jTab.badges") }]} />
      <div className="st-paper st-journey-strip" role="group" aria-label={ar ? "ملخص 30 يوم" : "30-day summary"}>
        <button type="button" data-paper onClick={() => { vibrate("tick"); setTab("month"); }}>
          <small>{ar ? "عادات 30ي" : "30d Habits"}</small>
          <b className="u-num" dir="ltr">{summary.consistencyPct === null ? "–" : `${summary.consistencyPct}%`}</b>
        </button>
        <button type="button" data-paper onClick={() => { vibrate("tick"); setTab("week"); }}>
          <small>{ar ? "تمرين 30ي" : "30d Gym"}</small>
          <b className="u-num">{summary.workouts30}</b>
        </button>
        <button type="button" data-paper onClick={() => { vibrate("tick"); setTab("body"); }}>
          <small>{ar ? "فرق الوزن" : "Weight Δ"}</small>
          <b className="u-num" dir="ltr">{summary.weightDelta30 === null ? "–" : `${summary.weightDelta30 > 0 ? "+" : ""}${summary.weightDelta30}`}</b>
        </button>
        <button type="button" data-paper onClick={() => { vibrate("tick"); setTab("badges"); }}>
          <small>{ar ? "أعلى سلسلة" : "Top Run"}</small>
          <b className="u-num">{summary.bestCurrentStreak > 0 ? `🔥${summary.bestCurrentStreak}` : "0"}</b>
        </button>
      </div>
      <div key={tab} className="stage seg-panel space-y-4" data-dir={segDir}>
        {tab === "week" && (
          <>
          <Safe name="WeekCard"><WeekCard us={us} first={settings.journeyStart} /></Safe>
          <Safe name="Road">
            <Road
              pace={pace({
                points: weightPoints,
                startKg: settings.startWeightKg,
                goalKg: settings.goalWeightKg,
                journeyStart: settings.journeyStart,
                wedding: settings.weddingDate,
                today,
                sleep: checkins.sleep,
                habitsOn: (d) => {
                  const { eligible, done } = allInfo(d);
                  return eligible ? done / eligible : null;
                },
              })}
              points={weightPoints}
              startKg={settings.startWeightKg}
              start={settings.journeyStart}
              wedding={settings.weddingDate}
            />
          </Safe>
          <Safe name="SleepChart"><Nights today={today} sleep={checkins.sleep} /></Safe>
          </>
        )}
        {tab === "month" && (
          <>
          <Safe name="MonthTab"><MonthTab us={us} onMonth={setMonth} /></Safe>
          <Safe name="MonthTell"><div className="u"><MonthTell key={month ?? today} us={us} start={month ?? monthStart(today)} /></div></Safe>
          <Safe name="MonthAgoCard"><MonthAgoCard us={us} /></Safe>
          <Safe name="YearCard"><YearCard settings={settings} weights={weightLogs} workoutDays={wDays} doneDays={doneDays} today={today} /></Safe>
          </>
        )}
        {tab === "reports" && (
          <ToolList
            grid
            tools={[
              { id: "report", tone: "u-blue", pic: <span className="lk-mini">{(grid?.rows.habits ?? []).map((v, i) => <i key={i} style={{ height: `${Math.max(12, 100 * (v ?? 0))}%` }} data-now={i === 6 || undefined} />)}</span>, note: pct === null ? null : `${pct}%`, emoji: "🗒️", title: t("report.title"), render: () => <WeeklyReport today={today} /> },
              { id: "mind", tone: "lk-lilac", pic: <Bean role={role} face="calm" size={64} bust />, emoji: "🧠", title: t("mind.title"), render: () => <MindCard today={today} /> },
              { id: "drinks", tone: "lk-clay", pic: <svg viewBox="0 0 44 40" width={58}><path d="M9 3c-3 4 3 5 0 9M19 3c-3 4 3 5 0 9" fill="none" stroke="var(--v-cup)" strokeWidth={3} strokeLinecap="round" opacity={0.5} /><path d="M2 16h28v12a10 10 0 0 1-10 10h-8A10 10 0 0 1 2 28Z" fill="var(--v-cup)" /><path d="M30 20h4a5 5 0 0 1 0 10h-4" fill="none" stroke="var(--v-cup)" strokeWidth={3.5} /></svg>, emoji: "☕", title: t("drink.title"), render: () => <DrinksCard today={today} /> },
              ...(settings.showMood
                ? [{
                    id: "moodHabits",
                    tone: "u-sun",
                    pic: <span className="lk-trio">{(["calm", "happy", "love"] as const).map((f) => <svg key={f} viewBox="-54 -152 108 124"><BeanShape role={role} face={f} legs={false} /></svg>)}</span>,
                    emoji: "🙂",
                    title: t("mh.title"),
                    render: () => (
                      <MoodHabitsCard from={chartFrom} today={today} moods={checkins.moods} levelOf={allLevelOf} describe={describeDay} lifts={lifts} />
                    ),
                  }]
                : []),
              { id: "journal", tone: "u-coral", pic: <svg viewBox="0 0 48 44" width={58}><rect x={7} y={6} width={36} height={36} rx={7} fill="var(--u-cloud)" /><rect x={3} y={2} width={36} height={36} rx={7} fill="#ff8a6b" /><path d="M12 13h18M12 20h18M12 27h11" stroke="#fff" strokeWidth={3} strokeLinecap="round" /></svg>, note: journalCount || null, emoji: "📓", title: t("rep.journal"), render: () => <JournalPanel /> },
            ]}
          />
        )}
        {tab === "body" && <Safe name="BodyPanel"><BodyPanel /></Safe>}
        {tab === "badges" && (
          <>
          <Safe name="Way"><Way start={settings.journeyStart} wedding={settings.weddingDate} today={today} /></Safe>
          <Safe name="Nest"><Nest settings={settings} weights={weightLogs} workoutDays={wDays} doneDays={doneDays} today={today} /></Safe>
          <Card className="st-paper">
            <CardTitle sub={t("hist.streakNote")}>{t("hist.streaks")}</CardTitle>
            <ul className="u v-runs">
              {tracked.map((h) => {
                const s = statsOf(h, daysFor(h.id), today, settings), rate = Math.round(s.last30 * 100);
                const name = displayName(h.name, lang);
                return (
                  <li key={h.id} aria-label={`${name}: ${t("hist.current")} ${s.current}, ${t("hist.best")} ${s.best}, ${t("hist.d30")} ${rate}%`}>
                    <button data-paper onClick={() => { vibrate("tap"); show({ k: "habits", id: h.id }); }}>
                      <i aria-hidden>{h.emoji}</i>
                      <span className="u-grow" aria-hidden><b dir="auto">{name}</b><span className="u-bar"><i style={{ width: `${rate}%` }} /></span></span>
                      <span className="v-run" aria-hidden><b className="u-num">{s.current > 0 ? `🔥${s.current}` : "0"}</b><small>{t("hist.best")} <span className="u-num">{s.best}</span></small></span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </Card>
          <Moments
            habits={tracked}
            daysFor={daysFor}
            today={today}
            away={away}
          />
          </>
        )}
      </div>
    </div>
  );
}

function Moments({
  habits,
  daysFor,
  today,
  away,
}: {
  habits: Habit[];
  daysFor: (id: string) => ReadonlySet<Day>;
  today: Day;
  away: (day: Day) => boolean;
}) {
  const { lang, t } = useI18n();
  const rows = habits
    .flatMap((h) => reachedMilestones(daysFor(h.id), h.startDay, today, away).map((m) => ({ ...m, emoji: h.emoji, name: h.name })))
    .sort((a, b) => (a.day < b.day ? 1 : -1))
    .slice(0, 8);
  if (rows.length === 0) return null;
  return (
    <Card className="st-paper">
      <CardTitle>{t("hist.milestones")}</CardTitle>
      <ul className="u v-wins">
        {rows.map((row) => (
          <li key={`${row.name}-${row.day}-${row.streak}`} aria-label={`${t("hist.milestone", { name: displayName(row.name, lang), n: row.streak })}, ${formatDay(row.day, { day: "numeric", month: "long" })}`}>
            <i aria-hidden>{row.emoji}</i><b className="u-num" aria-hidden>{row.streak}</b><small aria-hidden>{formatDay(row.day, { day: "numeric", month: "short" })}</small>
          </li>
        ))}
      </ul>
    </Card>
  );
}
