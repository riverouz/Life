"use client";

import { useState } from "react";
import type { Habit, Machine, WorkoutSet } from "@/lib/db";
import { addDays, addMonths, formatDay, monthStart, type Day } from "@/lib/dates";
import { EMPTY_DAYS, useCheckins, useDoneDays, useHabits, useEntries, useMachines, useNotes, useSets, useSettings, useToday, useWeights } from "@/lib/hooks";
import { moodByHabit, moodLabel, weekStartOf, weekStats } from "@/lib/insights";
import { isDue, scheduleOf } from "@/lib/schedule";
import { displayName } from "@/lib/i18n";
import { dayIsAway, habitStats, reachedMilestones } from "@/lib/streaks";
import { useI18n } from "@/lib/useI18n";
import { summarize, workoutDays } from "@/lib/workouts";
import { Icon } from "../Icon";
import { Card, CardTitle, PageHeader, Skeleton } from "../ui";
import { Heatmap, type HeatLevel } from "./Heatmap";
import { MoodHabitsCard } from "./MoodHabitsCard";
import { FlightPath } from "./FlightPath";
import { WeeklyReport } from "../care/WeeklyReport";
import { SleepChart } from "../care/SleepChart";
import { DrinksCard, MindCard } from "../care/Cards";
import { MonthRecapCard } from "../today/MonthRecap";
import { MonthAgoCard } from "../today/MonthAgo";
import { BodyPanel } from "../weight/WeightScreen";
import { Nest, YearCard } from "./Nest";
import { Segments, useSegDir, useSegment } from "../Segments";
import { Safe } from "../Safe";
import { StatsCard } from "./StatsCard";
import { GlanceTiles, type Glance } from "./GlanceTiles";
import { ToolList } from "../ToolList";
import { JournalPanel } from "./JournalPanel";
import { PaceCard } from "./PaceCard";
import { WorkingCard } from "./WorkingCard";
import { pace } from "@/lib/pace";
import { withAverage } from "@/lib/weightTrend";

const HIST_TABS = ["week", "month", "reports", "body", "badges"] as const;

/** Workouts aren't a daily habit, but "did I move today?" still belongs in the mood comparison. */
const WORKOUT_ID = "__workout";

function workoutHabit(firstDay: Day): Habit {
  return { id: WORKOUT_ID, name: "Workout", emoji: "🏋️", kind: "habit", sortOrder: 0, startDay: firstDay, archived: false, updatedAt: "", dirty: 0 };
}

function workoutLine(day: Day, sets: WorkoutSet[], byId: ReadonlyMap<string, Machine>, lang: "en" | "ar" = "en"): string | null {
  const daySets = sets.filter((s) => s.day === day);
  if (!daySets.length) return null;
  const ids = [...new Set(daySets.map((s) => s.machineId))];
  return ids
    .map((id) => {
      const m = byId.get(id);
      return m ? `${m.emoji} ${displayName(m.name, lang)} ${summarize(daySets.filter((s) => s.machineId === id), m.kind, lang)}` : null;
    })
    .filter(Boolean)
    .join(" · ");
}

function level(frac: number): HeatLevel {
  if (frac <= 0) return 0;
  if (frac < 0.34) return 1;
  if (frac < 0.67) return 2;
  if (frac < 1) return 3;
  return 4;
}

/** Everything that looks back, in one place: the week, the month, the body and the badges. */
/** "12 – 18 Dec", or "28 Nov – 4 Dec" when the week crosses months. */
function weekRange(ws: Day): string {
  const end = addDays(ws, 6);
  const sameMonth = ws.slice(0, 7) === end.slice(0, 7);
  return (sameMonth ? formatDay(ws, { day: "numeric" }) : formatDay(ws, { day: "numeric", month: "short" })) + " – " + formatDay(end, { day: "numeric", month: "short" });
}

export function JourneyScreen() {
  const { lang, t } = useI18n();
  const today = useToday();
  const settings = useSettings();
  const lists = useHabits();
  const doneDays = useDoneDays();
  const checkins = useCheckins();
  const sets = useSets();
  const machines = useMachines();
  const weightLogs = useWeights();
  const notes = useNotes();
  const journal = useEntries("journal");
  const [month, setMonth] = useState<Day | null>(null);
  const [filter, setFilter] = useState<string>("all");
  const [selected, setSelected] = useState<Day | null>(null);
  const [tab, setTab] = useSegment("journey", "week", HIST_TABS);
  const segDir = useSegDir(tab, HIST_TABS);

  if (!today || !settings || !lists || !doneDays || !checkins || !sets || !machines || !weightLogs) {
    return (
      <div className="space-y-4 pt-6" aria-busy>
        <Skeleton className="h-12 w-1/2" />
        <Skeleton className="h-96" />
      </div>
    );
  }

  const shown = month ?? monthStart(today);
  const tracked: Habit[] = [...lists.habits, ...(settings.supplementsEnabled ? lists.supplements : [])];
  const visible = filter === "all" ? lists.habits : tracked.filter((h) => h.id === filter);
  const daysFor = (id: string) => doneDays.get(id) ?? EMPTY_DAYS;
  const firstMonth = monthStart(settings.journeyStart < today ? settings.journeyStart : today);

  const away = (day: Day) => dayIsAway(day, settings.awayFrom, settings.awayUntil);
  const dayInfo = (day: Day) => {
    if (away(day)) return { eligible: 0, done: 0 };
    const eligible = visible.filter((h) => isDue(scheduleOf(h), day));
    const done = eligible.filter((h) => daysFor(h.id).has(day)).length;
    return { eligible: eligible.length, done };
  };
  const levelOf = (day: Day): HeatLevel | null => {
    if (day > today) return null;
    const { eligible, done } = dayInfo(day);
    if (!eligible) return null;
    return level(done / eligible);
  };

  const sel = selected ?? today;
  // What you wrote that day: journal pages first, an older day note when there's no page.
  const selText =
    (journal ?? [])
      .filter((e) => e.day === sel)
      .map((e) => String(e.data.text ?? "").trim())
      .filter(Boolean)
      .join("\n\n") || notes?.get(sel) || "";
  const selHabits = tracked.filter((h) => isDue(scheduleOf(h), sel) || daysFor(h.id).has(sel));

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

  const machineById = new Map(machines.map((m) => [m.id, m]));
  const selWorkout = workoutLine(sel, sets, machineById, lang);
  const insightInput = {
    habits: lists.habits,
    done: doneDays,
    ...checkins,
    workoutDays: wDays,
    weights: new Map(weightLogs.map((w) => [w.day, w.weightKg])),
    away,
  };
  const weightPoints = withAverage(weightLogs);
  const ws = weekStartOf(today);
  const week = weekStats(ws, addDays(ws, 6), today, insightInput);
  const lastWeek = weekStats(addDays(ws, -7), addDays(ws, -1), today, insightInput);
  const chartFrom = [addDays(today, -29), settings.journeyStart].sort()[1];
  const firstWorkout = [...wDays].sort()[0];
  // The week at a glance: habits, sleep and weight, each with its last few values.
  const last7 = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));
  const habitSeries = last7.map((d) => {
    const { eligible, done } = allInfo(d);
    return eligible ? Math.round((done / eligible) * 100) : null;
  });
  const sleepSeries = last7.map((d) => checkins.sleep.get(d) ?? null);
  const avg = (xs: (number | null)[]) => {
    const v = xs.filter((x): x is number => x != null);
    return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
  };
  const habitAvg = avg(habitSeries);
  const sleepAvg = avg(sleepSeries);
  const lastKg = weightPoints.at(-1);
  const glance: Glance[] = [
    ...(habitAvg != null ? [{ id: "habits", label: t("glance.habits"), value: String(Math.round(habitAvg)), unit: lang === "ar" ? "٪" : "%", hue: "var(--accent)", series: habitSeries }] : []),
    ...(sleepAvg != null ? [{ id: "sleep", label: t("glance.sleep"), value: sleepAvg.toFixed(1), unit: t("ring.h"), hue: "var(--c-sleep)", series: sleepSeries }] : []),
    ...(lastKg ? [{ id: "kg", label: t("glance.weight"), value: lastKg.avg.toFixed(1), unit: t("glance.kg"), hue: "var(--c-body)", series: weightPoints.slice(-8).map((p) => p.avg) }] : []),
  ];
  const lifts = firstWorkout
    ? moodByHabit([...lists.habits, workoutHabit(firstWorkout)], new Map([...doneDays, [WORKOUT_ID, wDays]]), checkins.moods, today)
    : moodByHabit(lists.habits, doneDays, checkins.moods, today);

  return (
    <div className="stage space-y-4">
      <PageHeader title={t("nav.journey")} sub={tab === "week" ? weekRange(ws) : undefined} />

      <Segments
        value={tab}
        onChange={setTab}
        items={[
          { id: "week", emoji: "📈", label: t("histTab.week") },
          { id: "month", emoji: "🗓️", label: t("histTab.month") },
          { id: "reports", emoji: "🗒️", label: t("histTab.reports") },
          { id: "body", emoji: "⚖️", label: t("jTab.body") },
          { id: "badges", emoji: "🪺", label: t("jTab.badges") },
        ]}
      />
      <div key={tab} className="stage seg-panel space-y-4" data-dir={segDir}>
        {tab === "week" && (
          <>
          <Safe name="GlanceTiles"><GlanceTiles tiles={glance} /></Safe>
          <Safe name="PaceCard">
            <PaceCard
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
          <Safe name="WorkingCard"><WorkingCard today={today} sleep={checkins.sleep} moods={checkins.moods} /></Safe>
          <Safe name="StatsCard">
            <StatsCard week={week} last={lastWeek} early={today < addDays(ws, 3)} workoutGoal={settings.workoutGoalDays >= 1 && settings.workoutGoalDays <= 7 ? settings.workoutGoalDays : 3} />
          </Safe>
          <Safe name="SleepChart"><SleepChart today={today} /></Safe>
          </>
        )}
        {tab === "month" && (
          <>
          <div className="-mx-4 flex gap-2 no-scrollbar overflow-x-auto px-4 pb-1" role="tablist" aria-label={t("hist.filter")}>
            {[{ id: "all", emoji: "✨", name: t("hist.all") } as const, ...tracked.map((h) => ({ ...h, name: displayName(h.name, lang) }))].map((h) => (
              <button
                key={h.id}
                role="tab"
                aria-selected={filter === h.id}
                onClick={() => setFilter(h.id)}
                className={`press min-h-11 shrink-0 rounded-full border px-4 text-sm font-semibold whitespace-nowrap ${
                  filter === h.id ? "border-transparent bg-accent text-accent-ink shadow-[0_6px_16px_-6px_rgb(243_194_90/0.7)]" : "border-line bg-card text-ink-2"
                }`}
              >
                {h.emoji} {h.name}
              </button>
            ))}
          </div>
          <Card>
            <div className="mb-3 flex items-center justify-between">
              <button
                onClick={() => setMonth(addMonths(shown, -1))}
                disabled={shown <= firstMonth}
                aria-label={t("hist.prev")}
                className="press grid size-11 place-items-center rounded-full bg-sunken disabled:opacity-30"
              >
                <Icon name="chevronLeft" />
              </button>
              <h2 className="text-lg font-bold">{formatDay(shown, { month: "long", year: "numeric" })}</h2>
              <button
                onClick={() => setMonth(addMonths(shown, 1))}
                disabled={shown >= monthStart(today)}
                aria-label={t("hist.next")}
                className="press grid size-11 place-items-center rounded-full bg-sunken disabled:opacity-30"
              >
                <Icon name="chevronRight" />
              </button>
            </div>
            <Heatmap
              month={shown}
              today={today}
              selected={sel}
              levelOf={levelOf}
              describe={(d) => {
                const { eligible, done } = dayInfo(d);
                return eligible ? t("hist.doneOf", { done, n: eligible }) : t("hist.notTracked");
              }}
              onSelect={setSelected}
            />
          </Card>
          <Card>
            <CardTitle>{sel === today ? t("hist.today") : formatDay(sel, { weekday: "long", day: "numeric", month: "long" })}</CardTitle>
            {selText && <p dir="auto" className="mb-2 line-clamp-6 text-[0.9375rem] whitespace-pre-line">{selText}</p>}
            {selHabits.length === 0 ? (
              selText ? null : <p className="text-ink-2">{t("hist.nothing")}</p>
            ) : (
              <>
                {sel !== today && <p className="mb-2 text-sm text-ink-3">{t("hist.fixToday")}</p>}
                {(checkins.moods.has(sel) || checkins.sleep.has(sel) || checkins.meals.some((m) => m.day === sel)) && (
                  <p className="mb-2 text-sm text-ink-2">{describeDay(sel, { withHabits: false, withWorkout: false })}</p>
                )}
                {selWorkout && <p className="tabular mb-2 text-sm text-ink-2">{selWorkout}</p>}
                <ul className="space-y-2">
                  {selHabits.map((h) => {
                    const done = daysFor(h.id).has(sel);
                    return (
                      <li key={h.id} className={`todo-row rounded-2xl${done ? " todo-row-done" : ""}`}>
                        <div className="flex min-h-14 w-full items-center gap-3 px-3 text-start" aria-label={done ? `${displayName(h.name, lang)} ✓` : undefined}>
                          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-sunken text-xl" aria-hidden>
                            {h.emoji}
                          </span>
                          <span className={`flex-1 font-semibold ${done ? "text-ink-3 line-through decoration-2 decoration-accent/60" : ""}`}>
                            <bdi>{displayName(h.name, lang)}</bdi>
                          </span>
                          <span
                            className={`grid size-8 shrink-0 place-items-center rounded-full border-2 ${
                              done ? "border-accent bg-accent text-accent-ink" : "border-line text-transparent"
                            }`}
                          >
                            <Icon name="check" className="size-5" />
                          </span>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </>
            )}
          </Card>
          <Safe name="MonthRecap"><MonthRecapCard today={today} /></Safe>
          <Safe name="MonthAgoCard"><MonthAgoCard today={today} /></Safe>
          <Safe name="YearCard"><YearCard settings={settings} weights={weightLogs} workoutDays={wDays} doneDays={doneDays} today={today} /></Safe>
          </>
        )}
        {tab === "reports" && (
          <ToolList
            tools={[
              { id: "report", hue: "var(--accent)", emoji: "🗒️", title: t("report.title"), render: () => <WeeklyReport today={today} /> },
              { id: "mind", hue: "var(--c-mind)", emoji: "🧠", title: t("mind.title"), render: () => <MindCard today={today} /> },
              { id: "drinks", hue: "var(--warm)", emoji: "☕", title: t("drink.title"), render: () => <DrinksCard today={today} /> },
              ...(settings.showMood
                ? [{
                    id: "moodHabits",
                    hue: "var(--c-mood)",
                    emoji: "🙂",
                    title: t("mh.title"),
                    render: () => (
                      <MoodHabitsCard from={chartFrom} today={today} moods={checkins.moods} levelOf={allLevelOf} describe={describeDay} lifts={lifts} />
                    ),
                  }]
                : []),
              { id: "journal", hue: "var(--c-mind)", emoji: "📓", title: t("rep.journal"), render: () => <JournalPanel /> },
            ]}
          />
        )}
        {tab === "body" && <Safe name="BodyPanel"><BodyPanel /></Safe>}
        {tab === "badges" && (
          <>
          <Safe name="FlightPath"><FlightPath start={settings.journeyStart} wedding={settings.weddingDate} today={today} /></Safe>
          <Safe name="Nest"><Nest settings={settings} weights={weightLogs} workoutDays={wDays} doneDays={doneDays} today={today} /></Safe>
          <Card>
            <CardTitle sub={t("hist.streakNote")}>{t("hist.streaks")}</CardTitle>
            <div className="grid grid-cols-[1fr_3.25rem_3.25rem_3.5rem] items-center gap-x-2 text-[0.6875rem] font-semibold text-ink-3" aria-hidden>
              <span />
              <span className="text-center">{t("hist.current")}</span>
              <span className="text-center">{t("hist.best")}</span>
              <span className="text-center">{t("hist.d30")}</span>
            </div>
            <ul className="mt-1 divide-y divide-[var(--line)]">
              {tracked.map((h) => {
                const s = habitStats(daysFor(h.id), h.startDay, today, scheduleOf(h), away);
                const name = displayName(h.name, lang);
                return (
                  <li key={h.id} className="grid min-h-12 grid-cols-[1fr_3.25rem_3.25rem_3.5rem] items-center gap-x-2 py-2"
                    aria-label={`${name}: ${t("hist.current")} ${s.current}, ${t("hist.best")} ${s.best}, ${t("hist.d30")} ${Math.round(s.last30 * 100)}%`}>
                    <span className="flex min-w-0 items-center gap-2 font-semibold">
                      <span aria-hidden>{h.emoji}</span>
                      <bdi className="truncate">{name}</bdi>
                    </span>
                    <span className="figure tabular text-center font-bold" aria-hidden>{s.current > 0 ? <>🔥{s.current}</> : <span className="text-ink-3">0</span>}</span>
                    <span className="figure tabular text-center font-bold text-ink-2" aria-hidden>{s.best}</span>
                    <span className="figure tabular text-center text-[0.8125rem] font-bold" aria-hidden style={{ color: s.last30 >= 0.7 ? "var(--c-food)" : "var(--ink-2)" }}>{Math.round(s.last30 * 100)}%</span>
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
    <Card>
      <CardTitle>{t("hist.milestones")}</CardTitle>
      <ul className="space-y-2">
        {rows.map((row) => (
          <li key={`${row.name}-${row.day}-${row.streak}`} className="todo-row flex min-h-14 items-center gap-3 rounded-2xl px-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-sunken text-xl" aria-hidden>
              {row.emoji}
            </span>
            <span className="flex-1 font-semibold">
              {t("hist.milestone", { name: displayName(row.name, lang), n: row.streak })}
            </span>
            <span className="text-sm text-ink-3">{formatDay(row.day, { day: "numeric", month: "short" })}</span>
          </li>
        ))}
      </ul>
    </Card>
  );
}
