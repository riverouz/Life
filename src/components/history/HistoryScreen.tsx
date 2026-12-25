"use client";

import { useState } from "react";
import type { Habit, Machine, WorkoutSet } from "@/lib/db";
import { addDays, addMonths, formatDay, monthStart, type Day } from "@/lib/dates";
import { EMPTY_DAYS, useCheckins, usePrefs, useDoneDays, useHabits, useEntries, useMachines, useNotes, useSets, useSettings, useToday, useWeights } from "@/lib/hooks";
import { moodByHabit, moodLabel } from "@/lib/insights";
import { isDue, scheduleOf } from "@/lib/schedule";
import { displayName } from "@/lib/i18n";
import { dayIsAway, reachedMilestones } from "@/lib/streaks";
import { useI18n } from "@/lib/useI18n";
import { summarize, workoutDays } from "@/lib/workouts";
import { show } from "@/lib/duo/overlay";
import { vibrate } from "@/lib/haptics";
import { Icon } from "../Icon";
import { Card, CardTitle, Skeleton } from "../ui";
import { weekPercent } from "@/lib/weekGrid";
import { statsOf } from "../us/health/data";
import { Nights } from "../us/me/Nights";
import { Bean, BeanShape } from "../us/Bean";
import { Way } from "../us/me/Way";
import { PageTop, Tabs } from "../us/me/Page";
import { Road } from "../us/me/Road";
import { useWeek, WeekGrid } from "../us/me/WeekGrid";
import { useNext } from "@/lib/next";
import { Heatmap, type HeatLevel } from "./Heatmap";
import { MonthTab } from "./MonthTab";
import { MoodHabitsCard } from "./MoodHabitsCard";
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
export function JourneyScreen() {
  const us = useUs();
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
  const grid = useWeek(today);
  const role = usePrefs().role, next = useNext();
  const pct = grid && weekPercent(grid.rows.habits);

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
  const weightPoints = withAverage(weightLogs);
  const chartFrom = [addDays(today, -29), settings.journeyStart].sort()[1];
  const firstWorkout = [...wDays].sort()[0];
  const lifts = firstWorkout
    ? moodByHabit([...lists.habits, workoutHabit(firstWorkout)], new Map([...doneDays, [WORKOUT_ID, wDays]]), checkins.moods, today)
    : moodByHabit(lists.habits, doneDays, checkins.moods, today);

  return (
    <div className="stage space-y-4 p-page">
      <PageTop title={t("nav.journey")} />
      <Tabs value={tab} onChange={setTab} items={[{ id: "week", label: t("histTab.week") }, { id: "month", label: t("histTab.month") }, { id: "body", label: t("jTab.body") }, { id: "reports", label: t("histTab.reports") }, { id: "badges", label: t("jTab.badges") }]} />
      <div key={tab} className="stage seg-panel space-y-4" data-dir={segDir}>
        {tab === "week" && (
          <>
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
          {grid && (
            <Safe name="WeekGrid">
              <section className="u p-card">
                <span className="p-title"><h2 className="u-h2">{t("histTab.week")}</h2>{pct !== null && <b className="u-num">{pct}%</b>}</span>
                <WeekGrid week={grid} today={today} />
              </section>
            </Safe>
          )}
          <Safe name="SleepChart"><Nights today={today} sleep={checkins.sleep} /></Safe>
          </>
        )}
        {tab === "month" && next && (
          <>
          <Safe name="MonthTab"><MonthTab us={us} /></Safe>
          <Safe name="MonthTell"><div className="u"><MonthTell us={us} start={monthStart(today)} /></div></Safe>
          <Safe name="MonthAgoCard"><MonthAgoCard today={today} /></Safe>
          <Safe name="YearCard"><YearCard settings={settings} weights={weightLogs} workoutDays={wDays} doneDays={doneDays} today={today} /></Safe>
          </>
        )}
        {tab === "month" && !next && (
          <>
          <div className="u p-tabs no-scrollbar" role="tablist" aria-label={t("hist.filter")}>
            {[{ id: "all", emoji: "✨", name: t("hist.all") } as const, ...tracked.map((h) => ({ ...h, name: displayName(h.name, lang) }))].map((h) => (
              <button
                key={h.id}
                role="tab"
                aria-selected={filter === h.id}
                onClick={() => setFilter(h.id)}
                className="u-chip"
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
                <ul className="u lk-was">
                  {selHabits.map((h) => { const done = daysFor(h.id).has(sel); return <li key={h.id} data-on={done || undefined} aria-label={`${displayName(h.name, lang)}${done ? " ✓" : ""}`}><i aria-hidden>{h.emoji}{done && <span><Icon name="check" className="size-4" /></span>}</i><b dir="auto">{displayName(h.name, lang)}</b></li>; })}
                </ul>
              </>
            )}
          </Card>
          <Safe name="MonthTell"><div className="u"><MonthTell key={shown} us={us} start={shown} /></div></Safe>
          <Safe name="MonthAgoCard"><MonthAgoCard today={today} /></Safe>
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
              { id: "journal", tone: "u-coral", pic: <svg viewBox="0 0 48 44" width={58}><rect x={7} y={6} width={36} height={36} rx={7} fill="var(--u-cloud)" /><rect x={3} y={2} width={36} height={36} rx={7} fill="#ff8a6b" /><path d="M12 13h18M12 20h18M12 27h11" stroke="#fff" strokeWidth={3} strokeLinecap="round" /></svg>, note: journal?.length || null, emoji: "📓", title: t("rep.journal"), render: () => <JournalPanel /> },
            ]}
          />
        )}
        {tab === "body" && <Safe name="BodyPanel"><BodyPanel /></Safe>}
        {tab === "badges" && (
          <>
          <Safe name="Way"><Way start={settings.journeyStart} wedding={settings.weddingDate} today={today} /></Safe>
          <Safe name="Nest"><Nest settings={settings} weights={weightLogs} workoutDays={wDays} doneDays={doneDays} today={today} /></Safe>
          <Card>
            <CardTitle sub={t("hist.streakNote")}>{t("hist.streaks")}</CardTitle>
            <ul className="u v-runs">
              {tracked.map((h) => {
                const s = statsOf(h, daysFor(h.id), today, settings), rate = Math.round(s.last30 * 100);
                const name = displayName(h.name, lang);
                return (
                  <li key={h.id} aria-label={`${name}: ${t("hist.current")} ${s.current}, ${t("hist.best")} ${s.best}, ${t("hist.d30")} ${rate}%`}>
                    <button onClick={() => { vibrate("tap"); show({ k: "habits", id: h.id }); }}>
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
    <Card>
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
