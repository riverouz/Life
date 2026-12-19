"use client";

import { suppPart } from "@/lib/suppTips";
import { bedtimeFor, bodyClock, wakeFor } from "@/lib/care";
import { bigDayOf, cutToday, journeyStoryId } from "@/lib/bigDay";
import { fittingsOf } from "@/lib/suit";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { addStand, addWater, deleteSet, repeatSession, toggleHabit, updateSettings } from "@/lib/actions";
import { addDays, daysBetween, DEFAULT_TZ, formatDay, weekday, type Day } from "@/lib/dates";
import { EMPTY_DAYS, useCheckins, useEntries, usePrefs, useDayCheckin, useDoneDays, useHabits, useImported, useMachines, useNotes, useSets, useSettings, useStand, useToday, useWatchDays, useWater, useWaists, useWeights } from "@/lib/hooks";
import { activeRun, MOODS } from "@/lib/insights";
import { heroNudge, saqrHello } from "@/lib/mascot";
import { pace } from "@/lib/pace";
import { withAverage } from "@/lib/weightTrend";
import { readiness, restingBaseline } from "@/lib/working";
import { lastSessionBefore, weekGym, workoutDays } from "@/lib/workouts";
import { MEAL_SLOTS } from "@/lib/db";
import { MEAL_SKIP_KIND, mealSkipId, mealsGoalFor, skippedOf } from "@/lib/meals";
import { JOURNAL_KIND, journalId } from "@/lib/journal";
import { celebrationFor } from "@/lib/celebrate";
import { isDue, scheduleOf } from "@/lib/schedule";
import { dayIsAway, habitStats, type HabitStats } from "@/lib/streaks";
import { countWords, displayName, greetingKey, MOOD_KEYS, type Key } from "@/lib/i18n";
import { toast } from "@/lib/toast";
import { flySpark } from "@/lib/spark";
import { chime } from "@/lib/chime";
import { offerUndo } from "@/lib/undo";
import { useI18n } from "@/lib/useI18n";
import { WidgetSync } from "@/lib/widget";
import { ChallengeCard } from "./ChallengeCard";
import { RamadanCard } from "./RamadanCard";
import { BedtimeNudge } from "./BedtimeNudge";
import { TomorrowCard } from "./TomorrowCard";
import { HeavyDaysCard } from "./HeavyDays";
import { WHATS_NEW_ID, WhatsNew } from "./WhatsNew";
import { FridayStory } from "../care/WeekStory";
import { CalmSheet, useCalm } from "../care/CalmCheck";
import { WeddingMorningStory } from "../care/JourneyStory";
import { BackupNudge } from "./BackupNudge";
import { Card, CardTitle, Skeleton, vibrate } from "../ui";

const TONE: Record<HabitStats["status"], Tone> = {
  "done-today": "accent",
  new: "muted",
  "on-track": "muted",
  "missed-once": "warm",
  "missed-twice": "rose",
  rest: "muted",
};

import { WeightSheet } from "../WeightSheet";
import { MoreToLog } from "./MoreToLog";
import { ClearYourHead } from "./ClearYourHead";
import { lastDays, TodayGrid } from "./TodayGrid";
import { TASK_KIND, tasksFor, tasksOf, type Task } from "@/lib/brainDump";
import { whatNeedsYou } from "@/lib/needsYou";
import { weekStartOf } from "@/lib/insights";
import { CHECK_ID, CHECK_KIND, checklistRows, cleanCheckState } from "@/lib/checklist";
import { putEntry } from "@/lib/entries";
import { AppUpdateCard } from "./AppUpdateCard";
import { WatchCard } from "./WatchCard";
import { WAKE_HABIT, WALK_HABIT } from "@/lib/healthImport";
import { useHealth } from "@/lib/healthBridge";
import { PlainList } from "./PlainList";
import { MilestoneOverlay } from "./MilestoneOverlay";
import { LettersOpen } from "./LettersOpen";
import { isFinalWeek, milestoneId } from "@/lib/journey";
import { JournalSheet, MealsSheet, MoodSheet, SleepSheet, type TodaySheet } from "./TodaySheets";
import { type Tone, type TodoItem } from "./TodoList";
import { WeddingHero, type HeroNext } from "./clean/WeddingHero";
import { EveningCheckin, type OpenSupp } from "./EveningCheckin";
import { PlateauNote } from "./PlateauNote";
import { eveningSteps, isEvening, windingDown, type EveningInput } from "@/lib/evening";
import { OPEN_SHEET_EVENT, OPEN_SHEET_KEY } from "@/lib/quick";
import { nextUp, periodOf, timeOf, type DayClock } from "@/lib/timeline";
import { clockNow, TaskList, TodayTop, type TimelineNote } from "./clean/TodayCards";
import { ModeChips } from "../settings/ModesCard";
import { NewYearCard } from "./NewYearCard";
import { WeddingDayCard } from "./WeddingDay";
import { useWelcomeDue, Welcome } from "./Welcome";
import { DayDoneBurst, DayDoneWatch, SaqrWatch } from "./DayDone";
import { Safe } from "@/components/Safe";
import { checklist, habitPart, isLate, partOf, withModes, type ChecklistConfig, type ChecklistInput, type DayFacts, type TodoBase } from "@/lib/todo";
import { occasionOf } from "@/lib/hijri";
import { waterBehind } from "@/lib/waterGoal";

/** A habit about going to bed, placed at bedtime when it has no reminder time. */
const BED_HABIT = /\bbed\b|bedtime|sleep by|نوم|فراش|سرير/i;

/** "Good morning" becomes "Good morning, Mohammed" once a name is set. A question keeps its mark at the end. */
function withName(greeting: string, name: string, lang: string) {
  const n = name.trim();
  if (!n) return greeting;
  const sep = lang === "ar" ? "، " : ", ";
  const q = greeting.match(/[?؟]$/);
  return q ? `${greeting.slice(0, -1)}${sep}${n}${q[0]}` : `${greeting}${sep}${n}`;
}

function hourIn(tz: string) {
  return Number(new Intl.DateTimeFormat("en-GB", { hour: "numeric", hourCycle: "h23", timeZone: tz }).format(new Date()));
}

export function TodayScreen() {
  const { lang, t } = useI18n();
  const today = useToday();
  const settings = useSettings();
  const prefs = usePrefs();
  const lists = useHabits();
  const doneDays = useDoneDays();
  const weights = useWeights();
  const waists = useWaists();
  const checkin = useDayCheckin(today);
  const watchDay = useImported(today);
  const checkins = useCheckins();
  const watchWeeks = useWatchDays(today ? addDays(today, -21) : null);
  const health = useHealth();
  const notes = useNotes();
  const skips = useEntries(MEAL_SKIP_KIND);
  const journal = useEntries(JOURNAL_KIND);
  const suitRows = useEntries("suit");
  const taskRows = useEntries(TASK_KIND);
  const checkRows = useEntries(CHECK_KIND);
  const calm = useCalm(today);
  const [calmOpen, setCalmOpen] = useState(false);
  const water = useWater(today);
  const stand = useStand(today);
  const sets = useSets();
  const machines = useMachines();
  const router = useRouter();
  const [weightOpen, setWeightOpen] = useState(false);
  const [sheet, setSheet] = useState<TodaySheet>(null);
  const [eveOpen, setEveOpen] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const [timeline, setTimeline] = useState(false);
  const welcome = useWelcomeDue();
  // Journey's "Write the first page", a widget button, a reminder or a shortcut lands here with a sheet open.
  useEffect(() => {
    const open = (which: string | null) => {
      if (which === "note" || which === "mood" || which === "meals" || which === "sleep") setSheet(which);
      else if (which === "weight") setWeightOpen(true);
      else if (which === "checkin") setEveOpen(true);
    };
    let first: string | null = null;
    try {
      first = sessionStorage.getItem(OPEN_SHEET_KEY);
      if (first) sessionStorage.removeItem(OPEN_SHEET_KEY);
    } catch {}
    if (first) open(first);
    const onOpen = (e: Event) => {
      try {
        sessionStorage.removeItem(OPEN_SHEET_KEY);
      } catch {}
      open((e as CustomEvent<string>).detail);
    };
    window.addEventListener(OPEN_SHEET_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_SHEET_EVENT, onOpen);
  }, []);

  if (!today || !settings || !lists || !doneDays || !weights || !checkin || !sets) {
    return (
      <div className="space-y-4 pt-6" aria-busy>
        <Skeleton className="h-[248px]" />
        <Skeleton className="h-24" />
        <Skeleton className="h-52" />
      </div>
    );
  }

  const away = (day: Day) => dayIsAway(day, settings.awayFrom, settings.awayUntil);
  const daysFor = (id: string) => doneDays.get(id) ?? EMPTY_DAYS;
  const dueHabits = away(today) ? [] : lists.habits.filter((h) => isDue(scheduleOf(h), today));
  const doneCount = dueHabits.filter((h) => daysFor(h.id).has(today)).length;
  const total = dueHabits.length;
  const todayWeight = weights.find((w) => w.day === today);
  const latest = weights.at(-1);

  const toggle = async (id: string, day: Day, from?: HTMLElement) => {
    const wasDone = daysFor(id).has(day);
    const nowDone = await toggleHabit(id, day);
    const habit = lists.habits.find((h) => h.id === id);
    const label = displayName(habit?.name ?? "", lang) || t("undo.that");
    offerUndo(nowDone ? t("undo.tick", { name: label }) : t("undo.clear", { name: label }), async () => {
      await toggleHabit(id, day);
    });
    if (wasDone || day !== today || !habit) return; // only cheer fresh ticks of real habits
    const after = new Set(daysFor(id)).add(day);
    const plan = scheduleOf(habit);
    const c = celebrationFor(habit, habitStats(after, habit.startDay, today, plan, away).current, doneCount + 1 === total, total, lang);
    if (c) toast(c.emoji, c.text);
    const all = doneCount + 1 === total && total > 0;
    if (all) chime();
    flySpark(from, all ? "all" : "tick");
  };

  const sleepFromWatch = watchDay?.sleep != null && watchDay.sleep === checkin.sleep;
  const waterCount = water?.count ?? 0;
  const standCount = stand?.count ?? 0;
  const unit = settings.waterUnit === "glass" ? t("unit.glass") : t("unit.bottle");
  const addGlass = (d: number, from?: HTMLElement) => {
    if (d > 0) flySpark(from, waterCount + d === settings.waterGoal ? "waterGoal" : "water");
    void (async () => {
      const after = await addWater(today, d);
      if (after === waterCount) return;
      offerUndo(d > 0 ? t("undo.waterAdd", { unit }) : t("undo.waterRemove", { unit }), async () => {
        await addWater(today, waterCount - after);
      });
    })();
  };
  const addStandUp = (d: number, from?: HTMLElement) => {
    if (d > 0) flySpark(from, "stand");
    void (async () => {
      const after = await addStand(today, d);
      if (after === standCount) return;
      offerUndo(d > 0 ? t("undo.stand") : t("undo.unstand"), async () => {
        await addStand(today, standCount - after);
      });
    })();
  };
  const note = notes?.get(today) ?? "";
  const page = journal?.find((e) => e.id === journalId(today));
  const pageText = page ? String(page.data.text ?? "").trim() : note;
  const skipped = skippedOf(skips?.find((e) => e.id === mealSkipId(today))?.data);
  const mood = MOODS.find((m) => m.value === checkin.mood);

  const cfg: ChecklistConfig = {
    showSleep: settings.showSleep,
    showMood: settings.showMood,
    showMeals: settings.showMeals,
    showNotes: settings.showNotes,
    showStands: settings.showStands,
    waterGoal: settings.waterGoal,
    standGoal: settings.standGoal || 8,
    workoutGoal: settings.workoutGoalDays >= 1 && settings.workoutGoalDays <= 7 ? settings.workoutGoalDays : 3,
    mealsGoal: mealsGoalFor(prefs.mealsPerDay, false),
  };
  const trained = workoutDays(sets);
  const gymFor = (d: Day) => weekGym(d, trained, settings.gymDays || "", cfg.workoutGoal);
  const rowsFor = (d: Day, facts: DayFacts) => {
    const gym = gymFor(d);
    const input: ChecklistInput = {
      cfg,
      facts,
      habits: away(d)
        ? []
        : lists.habits
            .filter((h) => isDue(scheduleOf(h), d))
            .map((h) => ({ id: h.id, done: daysFor(h.id).has(d), time: scheduleOf(h).remindAt ?? null, order: lists.habits.indexOf(h) })),
      supplements: settings.supplementsEnabled ? lists.supplements.map((s, i) => ({ id: s.id, done: daysFor(s.id).has(d), order: i })) : [],
      away: away(d),
      trained: trained.has(d),
      trainedWeekSoFar: gym.done,
      restDay: gym.plan != null && !gym.plan.has(weekday(d)),
    };
    // Modes describe right now, so they reshape today only and leave past days as they were.
    return checklist(d === today ? withModes(input, { travel: prefs.travel, ramadan: prefs.ramadan }) : input);
  };

  const mealsLogged = MEAL_SLOTS.filter((slot) => checkin.meals[slot]).length;
  const todayRows = rowsFor(today, {
    sleep: checkin.sleep != null,
    weight: Boolean(todayWeight),
    water: waterCount,
    stand: standCount,
    meals: mealsLogged,
    mealsSkipped: skipped.length,
    mood: checkin.mood != null,
    note: Boolean(pageText),
  });
  const habitById = new Map([...lists.habits, ...lists.supplements].map((h) => [h.id, h]));
  // One-off things from "Clear your head": today's, and any left open from the last week.
  const tasks = today ? tasksFor(tasksOf(taskRows), today) : [];
  const taskById = new Map(tasks.map((x) => [`task-${x.id}`, x]));
  const taskTodos: TodoBase[] = tasks.map((x) => ({ key: `task-${x.id}`, kind: "task", done: x.done, time: x.day === today ? x.time : null }));
  const toggleTask = (x: Task) =>
    putEntry({ id: x.id, kind: TASK_KIND, day: x.day, data: { title: x.title, emoji: x.emoji, time: x.time, done: !x.done } });

  /** "2 of 2 · 1 healthy · 1 skipped": what's logged against how many meals you eat. */
  const mealsSub = () => {
    if (!mealsLogged && !skipped.length) return null;
    const parts: string[] = [];
    const goal = prefs.ramadan ? mealsGoalFor(prefs.mealsPerDay, true) : mealsGoalFor(prefs.mealsPerDay, false);
    if (mealsLogged) parts.push(prefs.mealsPerDay === 0 || mealsLogged >= goal ? countWords(t("todo.mealsN", { n: mealsLogged }), lang) : t("todo.mealsOf", { n: mealsLogged, goal }));
    const healthy = MEAL_SLOTS.filter((slot) => checkin.meals[slot] === "healthy").length;
    if (healthy) parts.push(t("todo.mealsHealthy", { n: healthy }));
    if (skipped.length) parts.push(t("todo.mealsSkipped", { n: skipped.length }));
    return parts.join(" · ");
  };

  /** Gives each row of the day its face: emoji, words, and what a tap does. */
  const decorate = (row: TodoBase): TodoItem => {
    switch (row.kind) {
      case "sleep":
        return {
          ...row,
          emoji: "😴",
          title: t("todo.sleep"),
          sub:
            checkin.sleep == null
              ? health.native && health.available !== false
                ? t(health.connected ? "sleep.watchWaitingRow" : "sleep.watchOffer")
                : null
              : [
                  sleepFromWatch
                    ? t("watch.fromWatch", { h: Math.floor(checkin.sleep), m: Math.round((checkin.sleep % 1) * 60) })
                    : t("todo.hours", { n: checkin.sleep }),
                  ...(watchDay?.spo2 ? [t("watch.spo2", { n: watchDay.spo2 })] : []),
                ].join(" · "),
          onTap: () => setSheet("sleep"),
        };
      case "weight": {
        const todayWaist = waists?.find((w) => w.day === today);
        const lastWaist = waists?.at(-1);
        const waistDue = settings.showWaist !== false && !todayWaist && (!lastWaist || daysBetween(lastWaist.day, today) >= 6);
        const kgLine = todayWeight
          ? todayWeight.weightKg.toFixed(1)
          : latest
            ? latest.weightKg.toFixed(1)
            : null;
        return {
          ...row,
          emoji: "⚖️",
          title: t("todo.weight"),
          sub: todayWaist && kgLine
            ? t("waist.logged", { kg: kgLine, cm: todayWaist.cm })
            : waistDue
              ? t("waist.due")
              : todayWeight
                ? t("today.weightNow", { n: todayWeight.weightKg.toFixed(1) })
                : latest
                  ? t("today.weightLast", { n: latest.weightKg.toFixed(1) })
                  : null,
          tone: waistDue ? "warm" : undefined,
          onTap: () => setWeightOpen(true),
        };
      }
      case "habit": {
        const h = habitById.get(row.key)!;
        const stats = habitStats(daysFor(h.id), h.startDay, today, scheduleOf(h), away);
        return {
          ...row,
          // A habit about going to bed sits at your bedtime on the timeline.
          time: row.time ?? (BED_HABIT.test(h.name) ? bedtimeFor(prefs, daysBetween(today, settings.weddingDate)) : null),
          part: row.time ? undefined : habitPart(h.name),
          emoji: h.emoji,
          title: displayName(h.name, lang),
          // Only a streak of three days or more earns words under a habit; the watch adds what it saw.
          sub:
            [
              WAKE_HABIT.test(h.name) && watchDay?.wake ? t("watch.woke", { t: watchDay.wake }) : null,
              WALK_HABIT.test(h.name) && watchDay?.steps ? t("watch.stepsMark", { n: watchDay.steps.toLocaleString("en") }) : null,
              stats.current >= 3 ? `🔥 ${stats.current}` : null,
            ]
              .filter(Boolean)
              .join(" · ") || null,
          tone: row.done ? "accent" : TONE[stats.status],
          onTap: (el) => toggle(h.id, today, el),
        };
      }
      case "supp": {
        const s = habitById.get(row.key)!;
        const at = scheduleOf(s).remindAt;
        return { ...row, time: at ?? null, part: at ? partOf({ kind: "supp", time: at }) : suppPart(s.name), emoji: s.emoji, title: displayName(s.name, lang), sub: null, onTap: (el) => toggle(s.id, today, el) };
      }
      case "workout": {
        const previous = lastSessionBefore(sets, today);
        const liveIds = new Set((machines ?? []).filter((m) => !m.archived).map((m) => m.id));
        const again = !trained.has(today) && previous && previous.sets.some((s) => liveIds.has(s.machineId));
        return {
          ...row,
          emoji: "🏋️",
          title: t("todo.workout"),
          sub: t("todo.workoutSub", { n: gymFor(today).done, goal: gymFor(today).goal }),
          tone: "accent",
          onTap: () => {
            try {
              sessionStorage.setItem("seg-plan", "gym");
            } catch {}
            router.push("/plan");
          },
          side: again
            ? {
                label: t("work.again"),
                onTap: () => {
                  void (async () => {
                    const ids = await repeatSession(today, previous.sets, liveIds);
                    if (ids.length) offerUndo(t("undo.workout"), async () => { for (const id of ids) await deleteSet(id); });
                  })();
                },
              }
            : undefined,
        };
      }
      case "water": {
        const behind = prefs.ramadan || occasionOf(today) === "ramadan" ? 0 : waterBehind(waterCount, settings.waterGoal, hourIn(settings.timezone || DEFAULT_TZ));
        return {
          ...row,
          emoji: "💧",
          title: t("todo.water"),
          sub: [
            t("todo.waterSub", { n: waterCount, goal: settings.waterGoal, have: ((waterCount * settings.waterUnitMl) / 1000).toFixed(1) }),
            ...(behind ? [t("todo.waterBehind", { n: behind })] : []),
          ].join(" · "),
          tone: "accent",
          onTap: (el) => addGlass(1, el),
          counter: { onMinus: () => addGlass(-1), canMinus: waterCount > 0, minusLabel: t("water.remove", { unit }), plusLabel: t("water.add", { unit }), frac: settings.waterGoal ? waterCount / settings.waterGoal : 0 },
        };
      }
      case "stand":
        return {
          ...row,
          emoji: "🧍",
          title: t("todo.stand", { n: cfg.standGoal }),
          sub: [
            t("todo.standSub", { n: standCount, goal: cfg.standGoal }),
            ...(watchDay?.steps != null ? [t("watch.stepsMark", { n: watchDay.steps.toLocaleString("en") })] : []),
            ...(watchDay?.km ? [t("watch.km", { n: watchDay.km })] : []),
          ].join(" · "),
          tone: "accent",
          onTap: (el) => addStandUp(1, el),
          counter: { onMinus: () => addStandUp(-1), canMinus: standCount > 0, minusLabel: t("stand.remove"), plusLabel: t("stand.add"), frac: standCount / cfg.standGoal },
        };
      case "meals":
        return {
          ...row,
          emoji: prefs.ramadan ? "🌙" : "🍽️",
          title: prefs.ramadan ? t("todo.mealsRamadan", { s: prefs.suhoor, i: prefs.iftar }) : t("todo.meals"),
          sub: mealsSub(),
          onTap: () => setSheet("meals"),
        };
      case "mood":
        return {
          ...row,
          emoji: mood?.emoji ?? "🙂",
          title: t("todo.mood"),
          sub: [mood ? t(MOOD_KEYS[mood.value - 1]) : null, watchDay?.resting != null ? `❤️ ${watchDay.resting}` : null].filter(Boolean).join(" · ") || null,
          onTap: () => setSheet("mood"),
        };
      case "note":
        return { ...row, emoji: "📓", title: t("todo.note"), sub: pageText ? pageText.split("\n")[0] : null, onTap: () => setSheet("note") };
      case "task": {
        const x = taskById.get(row.key)!;
        return {
          ...row,
          emoji: x.emoji,
          title: x.title,
          sub: x.day < today ? t("todo.taskFrom", { day: formatDay(x.day, { weekday: "long" }) }) : null,
          onTap: () => {
            vibrate("tap");
            void toggleTask(x);
          },
        };
      }
    }
  };
  const todos = [...todayRows, ...taskTodos].map(decorate);

  const closed = todos.filter((i) => i.done).length;
  const occasion = occasionOf(today);
  const hour = hourIn(settings.timezone || DEFAULT_TZ);
  const activeSet = new Set([...doneDays.values()].flatMap((d) => [...d]));
  // The last stretch: a haircut day, or a big day that earns a calm minute.
  const leftNow = daysBetween(today, settings.weddingDate);
  const bigDay = bigDayOf(today, settings.weddingDate, fittingsOf(suitRows ?? []).map((f) => f.day));
  const cut = prefs.role === "bride" ? null : cutToday(leftNow, settings.weddingDate, prefs.groomOff);
  const dayNotes: TimelineNote[] = [];
  if (cut) {
    const key = cut.kind === "lastCut" ? "cut.todayLastCut" : cut.kind === "beard" ? "cut.todayBeard" : "cut.todayCut";
    dayNotes.push({ id: "cut", emoji: cut.kind === "beard" ? "🧔" : "💈", text: t(key), tone: "gold" });
  }
  if (bigDay) {
    dayNotes.push({
      id: "calm",
      emoji: calm ? "✓" : "🫶",
      text: calm ? t("calm.doneLine", { a: calm.before, b: calm.after }) : t(`calm.big.${bigDay}` as Key),
      tone: "calm",
      onClick: () => setCalmOpen(true),
    });
  }
  const dayClock: DayClock = {
    wake: wakeFor(prefs, leftNow),
    bed: bedtimeFor(prefs, leftNow),
    gym: prefs.gymAt,
    mealsPerDay: prefs.mealsPerDay,
    mealsDone: mealsLogged + skipped.length,
    ramadan: prefs.ramadan || occasion === "ramadan",
    suhoor: prefs.suhoor,
    iftar: prefs.iftar,
  };
  // What the top card points at: the next open row on today's timeline, or the evening check-in.
  const nowClock = clockNow(settings.timezone || DEFAULT_TZ);
  const upNext = nextUp(todos, dayClock, nowClock);
  // The line under the greeting: how many things need you today, and the first few by name.
  const weddingDue = checklistRows(settings.weddingDate, prefs.role, cleanCheckState(checkRows?.find((e) => e.id === CHECK_ID)?.data), [])
    .flatMap((r) => (r.kind !== "linked" && !r.done && r.day <= today ? [{ id: r.id, day: r.day, title: r.kind === "custom" ? r.title : t(`ck.${r.id}` as Key) }] : []));
  const needs = whatNeedsYou({
    today,
    now: nowClock,
    tasks,
    wedding: weddingDue,
    late: todos.filter((i) => i.kind !== "task" && !i.counter && isLate(i, nowClock)).map((i) => ({ key: i.key, title: i.title })),
  });
  const needsHead = needs.length === 0 ? t("needs.none") : needs.length === 1 ? t("needs.one") : needs.length === 2 ? t("needs.two") : countWords(t("needs.many", { n: needs.length }), lang);
  const needsLine = needs.length ? `${needsHead}: ${needs.slice(0, 3).map((n) => n.title).join(lang === "ar" ? "، " : ", ")}` : needsHead;
  const openSupps: OpenSupp[] = todos.filter((i) => i.kind === "supp" && !i.done).map((i) => ({ id: i.key, emoji: i.emoji, title: i.title }));
  const eveInput: EveningInput = {
    showMood: settings.showMood,
    mood: checkin.mood,
    showMeals: settings.showMeals,
    mealsGoal: mealsGoalFor(prefs.mealsPerDay, prefs.ramadan || occasion === "ramadan"),
    meals: checkin.meals,
    skipped,
    openSupps: openSupps.length,
    showNotes: settings.showNotes !== false,
    hasJournal: Boolean(pageText),
  };
  const eveLeft = isEvening(nowClock) ? eveningSteps(eveInput).length : 0;
  // Wind-down: an hour before bed, Today keeps only tonight's rows and goes quiet.
  const winding = prefs.windDownMode && !showAll && windingDown(nowClock, dayClock.bed, dayClock.wake);
  const listItems = winding
    ? todos.filter((i) => {
        const at = timeOf(i, dayClock);
        return at != null && (periodOf(at, dayClock.wake) === "evening" || periodOf(at, dayClock.wake) === "night");
      })
    : todos;
  const heroNext: HeroNext | null = upNext ? { key: upNext.item.key, emoji: upNext.item.emoji, title: upNext.item.title, time: upNext.time, late: upNext.late } : null;
  const hello = saqrHello({
    run: activeRun(activeSet, today),
    activeToday: activeSet.has(today),
    activeYesterday: activeSet.has(addDays(today, -1)),
    activeDayBefore: activeSet.has(addDays(today, -2)),
    everActive: [...activeSet].some((d) => d < today),
    left: daysBetween(today, settings.weddingDate),
    hour,
    nudge: heroNudge({
      sleep: checkin.sleep,
      water: waterCount,
      hour,
      sinceWeigh: latest ? daysBetween(latest.day, today) : null,
      month: Number(today.slice(5, 7)),
      goal: settings.waterGoal,
      fasting: prefs.ramadan || occasion === "ramadan",
      steps: watchDay?.steps ?? null,
      resting: watchDay?.resting ?? null,
      restingUsual: watchWeeks ? restingBaseline(watchWeeks, today) : null,
      bigDay: !!bigDay && !calm,
    }),
  });

  // The week's wedding readiness, under the countdown.
  const habitsOn = (d: Day) => {
    if (away(d)) return null;
    const due = lists.habits.filter((h) => isDue(scheduleOf(h), d));
    return due.length ? due.filter((h) => daysFor(h.id).has(d)).length / due.length : null;
  };
  const weighPoints = withAverage(weights);
  const ready =
    checkins && watchWeeks
      ? readiness({
          today,
          sleep: checkins.sleep,
          watch: watchWeeks,
          habitsOn,
          // Weight pace counts once there are a few weigh-ins to make a trend.
          weight: weighPoints.length < 3 ? null : pace({
            points: weighPoints,
            startKg: settings.startWeightKg,
            goalKg: settings.goalWeightKg,
            journeyStart: settings.journeyStart,
            wedding: settings.weddingDate,
            today,
            sleep: checkins.sleep,
            habitsOn,
          }).weight,
        })
      : null;

  // For the grid: the weight trend now and a week ago, and the next wedding to-do still ahead.
  const trendKg = weighPoints.at(-1)?.avg ?? latest?.weightKg ?? settings.startWeightKg;
  const weekAgoKg = [...weighPoints].reverse().find((pt) => pt.day <= addDays(today, -7))?.avg ?? null;
  const nextMilestone = (() => {
    const r = checklistRows(settings.weddingDate, prefs.role, cleanCheckState(checkRows?.find((e) => e.id === CHECK_ID)?.data), []).find(
      (x) => x.kind !== "linked" && !x.done && x.day >= today,
    );
    return r && r.kind !== "linked" ? { title: r.kind === "custom" ? r.title : t(`ck.${r.id}` as Key), day: r.day } : null;
  })();

  return (
    <div className="stage space-y-4" data-wind={winding ? "1" : undefined}>
      {winding && <div className="wind-dim" aria-hidden />}
      <Safe name="TodayTop">
        <TodayTop
          greeting={withName(t(occasion ? (`greet.${occasion}` as Key) : greetingKey(hourIn(settings.timezone || DEFAULT_TZ))), prefs.myName, lang)}
          today={today}
          left={daysBetween(today, settings.weddingDate)}
          wedding={settings.weddingDate}
          falconName={prefs.falconName}
          line={needs.length ? needsLine : undefined}
        />
      </Safe>
      {timeline && (
      <Safe
          name="WeddingHero"
          fallback={<p className="figure pt-6 text-6xl font-extrabold">{Math.max(0, daysBetween(today, settings.weddingDate))}</p>}
        >
          <WeddingHero
            settings={settings}
            prefs={prefs}
            today={today}
            done={closed}
            total={todos.length}
            hello={hello}
            ready={ready}
            next={heroNext}
            evening={eveLeft ? { n: eveLeft, onOpen: () => setEveOpen(true) } : null}
            sleep={checkin.sleep}
            water={settings.waterGoal ? { n: water?.count ?? 0, goal: settings.waterGoal } : null}
          />
        </Safe>
      )}

      {welcome && <Welcome settings={settings} prefs={prefs} today={today} />}
      {/* A milestone waits for the welcome and the what's new sheet, so two overlays never stack. */}
      <MilestoneOverlay left={daysBetween(today, settings.weddingDate)} prefs={prefs} ready={!welcome && prefs.seen.includes(WHATS_NEW_ID)} wedding={settings.weddingDate} />
      {daysBetween(today, settings.weddingDate) === 0 && (
        <>
          <Safe name="WeddingMorningStory">
            <WeddingMorningStory today={today} wedding={settings.weddingDate} ready={!welcome && prefs.seen.includes(milestoneId(0))} />
          </Safe>
          <Safe name="LettersOpen">
            <LettersOpen
              prefs={prefs}
              wedding={settings.weddingDate}
              ready={!welcome && prefs.seen.includes(milestoneId(0)) && prefs.seen.includes(journeyStoryId(settings.weddingDate))}
            />
          </Safe>
        </>
      )}
      <Safe name="FridayStory"><FridayStory today={today} ready={!welcome && prefs.seen.includes(WHATS_NEW_ID)} /></Safe>
      <DayDoneWatch done={closed} total={todos.length} today={today} />
      <DayDoneBurst quiet={prefs.quiet || winding} />
      <SaqrWatch activeToday={activeSet.has(today)} run={activeRun(activeSet, today)} complete={todos.length > 0 && closed >= todos.length} hour={hour} />
      <WidgetSync wedding={settings.weddingDate} lang={lang} done={closed} total={todos.length} falcon={prefs.falconName || undefined} water={water?.count ?? 0} waterGoal={settings.waterGoal} />
      <ModeChips />
      {!welcome && <Safe name="WhatsNew"><WhatsNew /></Safe>}

      {away(today) && settings.awayUntil && (
        <Card>
          <CardTitle>{t("away.title")}</CardTitle>
          <p className="text-[0.9375rem] text-ink-2">
            {t("away.body", { date: formatDay(settings.awayUntil, { weekday: "long", day: "numeric", month: "long" }) })}
          </p>
          <button
            onClick={() => updateSettings({ awayFrom: null, awayUntil: null })}
            className="press mt-3 min-h-12 rounded-2xl bg-sunken px-5 font-semibold"
          >
            {t("away.back")}
          </button>
        </Card>
      )}

      {lists.habits.length === 0 && <p className="px-1 text-[0.9375rem] text-ink-2">{t("habits.empty")}</p>}

      {winding && (
        <div className="wind-strip">
          <span aria-hidden>🌙</span>
          <span className="min-w-0 flex-1 truncate">{t("wind.strip", { bed: dayClock.bed })}</span>
          <button type="button" className="press font-bold text-accent" onClick={() => setShowAll(true)}>
            {t("wind.all")}
          </button>
        </div>
      )}

      {timeline ? (
        <>
          <Safe name="TaskList" fallback={<PlainList items={listItems} />}>
            <TaskList
              items={listItems}
              tz={settings.timezone || DEFAULT_TZ}
              clock={dayClock}
              showCount={daysBetween(today, settings.weddingDate) > 0 && isFinalWeek(daysBetween(today, settings.weddingDate), prefs.finalWeek)}
              bodyClock={bodyClock(prefs, daysBetween(today, settings.weddingDate))}
              notes={dayNotes} />
          </Safe>
          <button type="button" className="tg-timeline press w-full" onClick={() => setTimeline(false)}>
            {t("tg.grid")}
          </button>
        </>
      ) : (
          <Safe name="TodayGrid" fallback={<PlainList items={listItems} />}>
            <TodayGrid
              today={today}
              done={closed}
              total={todos.length}
              left={daysBetween(today, settings.weddingDate)}
              wedding={settings.weddingDate}
              perWeek={cfg.workoutGoal}
              ready={ready}
              week={Array.from({ length: 7 }, (_, i) => addDays(weekStartOf(today), i)).map((d) => ({ day: d, level: d > today ? null : habitsOn(d) }))}
              start={settings.journeyStart || today}
              nextMilestone={nextMilestone}
              weight={
                latest
                  ? {
                      kg: trendKg,
                      start: settings.startWeightKg,
                      goal: settings.goalWeightKg ?? null,
                      frac:
                        settings.goalWeightKg && settings.startWeightKg > settings.goalWeightKg
                          ? Math.max(0, Math.min(1, (settings.startWeightKg - trendKg) / (settings.startWeightKg - settings.goalWeightKg)))
                          : null,
                      week: weekAgoKg == null ? null : Math.round((trendKg - weekAgoKg) * 10) / 10,
                    }
                  : null
              }
              onWeigh={() => setWeightOpen(true)}
              next={upNext ? { item: upNext.item, time: upNext.time, late: upNext.late } : null}
              evening={eveLeft ? { n: eveLeft, onOpen: () => setEveOpen(true) } : null}
              water={todos.find((i) => i.kind === "water") ?? null}
              waterN={waterCount}
              waterGoal={settings.waterGoal}
              waterMl={settings.waterUnitMl}
              sleep={checkin.sleep}
              sleepWeek={[...lastDays(today, 6), today].map((d) => ({ day: d, h: d === today ? checkin.sleep : (checkins?.sleep.get(d) ?? null) }))}
              bed={dayClock.bed}
              wake={watchDay?.wake ?? dayClock.wake}
              onSleep={() => setSheet("sleep")}
              habits={todos
                .filter((i) => i.kind === "habit")
                .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
                .map((item) => ({ item, history: lastDays(today, 5).map((d) => daysFor(item.key).has(d)) }))}
              tasks={todos.filter((i) => i.kind === "task")}
              rest={todos.filter((i) => ["supp", "workout", "stand", "meals", "mood", "note"].includes(i.kind))}
              onTimeline={() => setTimeline(true)}
              winding={winding}
            />
          </Safe>
      )}

      {timeline && !winding && <Safe name="ClearYourHead"><ClearYourHead today={today} /></Safe>}

      {/* Only one extra note at a time sits under the list: the first one that has something to say. */}
      {!winding && <div className="one-note">
        <Safe name="AppUpdateCard"><AppUpdateCard /></Safe>
        {daysBetween(today, settings.weddingDate) === 0 && <Safe name="WeddingDay"><WeddingDayCard tz={settings.timezone || DEFAULT_TZ} /></Safe>}
        <Safe name="RamadanCard"><RamadanCard today={today} wedding={settings.weddingDate} /></Safe>
        <Safe name="NewYearCard"><NewYearCard today={today} wedding={settings.weddingDate} /></Safe>
        <Safe name="BedtimeNudge"><BedtimeNudge today={today} wedding={settings.weddingDate} tz={settings.timezone || DEFAULT_TZ} /></Safe>
        <Safe name="PlateauNote"><PlateauNote points={weighPoints} today={today} goalKg={settings.goalWeightKg ?? null} ready={ready} /></Safe>
        <Safe name="HeavyDaysCard"><HeavyDaysCard today={today} /></Safe>
        <Safe name="BackupNudge"><BackupNudge today={today} startDay={settings.journeyStart || today} /></Safe>
        {hourIn(settings.timezone || DEFAULT_TZ) >= 18 && (() => {
          const tomorrow = addDays(today, 1);
          const gym = gymFor(tomorrow);
          const count = rowsFor(tomorrow, { sleep: false, weight: false, water: 0, stand: 0, meals: 0, mood: false, note: false }).length;
          return (
            <Safe name="TomorrowCard">
              <TomorrowCard
                today={today}
                left={daysBetween(today, settings.weddingDate)}
                gymDay={gym.plan ? gym.plan.has(weekday(tomorrow)) : null}
                count={count}
              />
            </Safe>
          );
        })()}
        <Safe name="ChallengeCard"><ChallengeCard today={today} /></Safe>
        {/* Steps live on the stand-up row; the card is only for when that row is hidden. */}
        {!settings.showStands && <Safe name="WatchCard"><WatchCard today={today} /></Safe>}
      </div>}

      {!winding && <Safe name="MoreToLog"><MoreToLog today={today} /></Safe>}

      <SleepSheet open={sheet === "sleep"} onClose={() => setSheet(null)} day={today} sleep={checkin.sleep} fromWatch={sleepFromWatch} tz={settings.timezone || DEFAULT_TZ} />
      <CalmSheet open={calmOpen} onClose={() => setCalmOpen(false)} day={today} />
      <MoodSheet open={sheet === "mood"} onClose={() => setSheet(null)} day={today} mood={checkin.mood} />
      <JournalSheet open={sheet === "note"} onClose={() => setSheet(null)} day={today} mood={checkin.mood} note={note} />
      <EveningCheckin open={eveOpen} onClose={() => setEveOpen(false)} day={today} input={eveInput} supps={openSupps} />
      <MealsSheet open={sheet === "meals"} onClose={() => setSheet(null)} day={today} meals={checkin.meals} skipped={skipped} />
      <WeightSheet
        open={weightOpen}
        onClose={() => setWeightOpen(false)}
        day={today}
        initialKg={todayWeight?.weightKg ?? latest?.weightKg ?? settings.startWeightKg}
        initialWaist={waists?.find((w) => w.day === today)?.cm ?? null}
        showWaist={settings.showWaist !== false}
      />
    </div>
  );
}
