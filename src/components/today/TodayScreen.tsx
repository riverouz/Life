"use client";

import { useEffect, useState } from "react";
import { addStand, addWater, setDayNote, toggleHabit, updateSettings } from "@/lib/actions";
import { DEFAULT_TZ, formatDay, type Day } from "@/lib/dates";
import { EMPTY_DAYS, useDayCheckin, useDoneDays, useHabits, useImported, useNotes, useSettings, useStand, useToday, useWater, useWeights } from "@/lib/hooks";
import { MOODS } from "@/lib/insights";
import { celebrationFor } from "@/lib/celebrate";
import { isDue, scheduleOf } from "@/lib/schedule";
import { dayIsAway, habitStats, statusLine, type HabitStats } from "@/lib/streaks";
import { displayName, greetingKey, MOOD_KEYS, type Key } from "@/lib/i18n";
import { toast } from "@/lib/toast";
import { offerUndo } from "@/lib/undo";
import { useI18n } from "@/lib/useI18n";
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
import { CheckinCard } from "./CheckinCard";
import { AppUpdateCard } from "./AppUpdateCard";
import { WatchCard } from "./WatchCard";
import { CountdownCard } from "./CountdownCard";
import { DayRing } from "./DayRing";
import { MealsCard } from "./MealsCard";
import { TodoList, type Tone, type TodoItem } from "./TodoList";

function DayLine({ day, saved }: { day: Day; saved: string }) {
  const { t } = useI18n();
  const [text, setText] = useState(saved);
  useEffect(() => setText(saved), [saved, day]);
  return (
    <label className="block px-1">
      <span className="text-sm font-semibold tracking-wide text-ink-2 uppercase">{t("note.label")}</span>
      <input
        value={text}
        maxLength={280}
        placeholder={t("note.placeholder")}
        onChange={(e) => setText(e.target.value)}
        onBlur={() => {
          if (text.trim() !== saved) void setDayNote(day, text);
        }}
        id="day-line"
        className="mt-2 min-h-12 w-full rounded-2xl border border-line bg-card px-4 text-base outline-none"
      />
    </label>
  );
}

function isEvening(tz: string) {
  const hour = Number(new Intl.DateTimeFormat("en-GB", { hour: "numeric", hourCycle: "h23", timeZone: tz }).format(new Date()));
  return hour >= 17 || hour < 5;
}

function hhmmIn(tz: string) {
  return new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: tz }).format(new Date());
}

function hourIn(tz: string) {
  return Number(new Intl.DateTimeFormat("en-GB", { hour: "numeric", hourCycle: "h23", timeZone: tz }).format(new Date()));
}

export function TodayScreen() {
  const { lang, t } = useI18n();
  const today = useToday();
  const settings = useSettings();
  const lists = useHabits();
  const doneDays = useDoneDays();
  const weights = useWeights();
  const checkin = useDayCheckin(today);
  const watchDay = useImported(today);
  const notes = useNotes();
  const water = useWater(today);
  const stand = useStand(today);
  const [weightOpen, setWeightOpen] = useState(false);

  if (!today || !settings || !lists || !doneDays || !weights || !checkin) {
    return (
      <div className="space-y-4 pt-6" aria-busy>
        <Skeleton className="h-16 w-2/3" />
        <Skeleton className="h-36" />
        <Skeleton className="h-52" />
        <Skeleton className="h-40" />
      </div>
    );
  }

  const away = (day: Day) => dayIsAway(day, settings.awayFrom, settings.awayUntil);
  const daysFor = (id: string) => doneDays.get(id) ?? EMPTY_DAYS;
  const dueHabits = away(today) ? [] : lists.habits.filter((h) => isDue(scheduleOf(h), today));
  const doneCount = dueHabits.filter((h) => daysFor(h.id).has(today)).length;
  const total = dueHabits.length;
  const line = t(`line.${Number(today.replaceAll("-", "")) % 7}` as Key);
  const todayWeight = weights.find((w) => w.day === today);
  const latest = weights.at(-1);

  const toggle = async (id: string, day: Day) => {
    vibrate();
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
  };

  const evening = isEvening(settings.timezone || DEFAULT_TZ);
  const scrollTo = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  const waterCount = water?.count ?? 0;
  const standCount = stand?.count ?? 0;
  const unit = settings.waterUnit === "glass" ? t("unit.glass") : t("unit.bottle");
  const addGlass = (d: number) => {
    vibrate(d < 0 ? "tick" : "tap");
    void (async () => {
      const after = await addWater(today, d);
      if (after === waterCount) return;
      offerUndo(d > 0 ? t("undo.waterAdd", { unit }) : t("undo.waterRemove", { unit }), async () => {
        await addWater(today, waterCount - after);
      });
    })();
  };
  const addStandUp = (d: number) => {
    vibrate(d > 0 ? "tap" : "tick");
    void (async () => {
      const after = await addStand(today, d);
      if (after === standCount) return;
      offerUndo(d > 0 ? t("undo.stand") : t("undo.unstand"), async () => {
        await addStand(today, standCount - after);
      });
    })();
  };
  const note = notes?.get(today) ?? "";
  const mood = MOODS.find((m) => m.value === checkin.mood);

  const todos: TodoItem[] = [];
  if (settings.showSleep) {
    todos.push({
      key: "sleep",
      kind: "sleep",
      emoji: "😴",
      title: t("todo.sleep"),
      done: checkin.sleep != null,
      sub: checkin.sleep != null ? t("todo.hours", { n: checkin.sleep }) : null,
      onTap: () => scrollTo("checkin"),
    });
  }
  todos.push({
    key: "weight",
    kind: "weight",
    emoji: "⚖️",
    title: t("todo.weight"),
    done: Boolean(todayWeight),
    sub: todayWeight ? t("today.weightNow", { n: todayWeight.weightKg.toFixed(1) }) : latest ? t("today.weightLast", { n: latest.weightKg.toFixed(1) }) : null,
    onTap: () => setWeightOpen(true),
  });
  dueHabits.forEach((h) => {
    const stats = habitStats(daysFor(h.id), h.startDay, today, scheduleOf(h), away);
    const done = daysFor(h.id).has(today);
    todos.push({
      key: h.id,
      kind: "habit",
      emoji: h.emoji,
      title: displayName(h.name, lang),
      time: scheduleOf(h).remindAt ?? null,
      order: lists.habits.indexOf(h),
      done,
      sub: statusLine(stats, lang),
      tone: done ? "accent" : TONE[stats.status],
      onTap: () => toggle(h.id, today),
    });
  });
  if (settings.supplementsEnabled && !away(today)) {
    lists.supplements.forEach((s, i) =>
      todos.push({
        key: s.id,
        kind: "supp",
        emoji: s.emoji,
        title: displayName(s.name, lang),
        order: i,
        done: daysFor(s.id).has(today),
        sub: t("supp.title"),
        onTap: () => toggle(s.id, today),
      }),
    );
  }
  todos.push({
    key: "water",
    kind: "water",
    emoji: "💧",
    title: t("todo.water"),
    done: waterCount >= settings.waterGoal,
    sub: t("todo.waterSub", {
      n: waterCount,
      goal: settings.waterGoal,
      have: ((waterCount * settings.waterUnitMl) / 1000).toFixed(1),
    }),
    tone: "accent",
    onTap: () => addGlass(1),
    counter: { onMinus: () => addGlass(-1), canMinus: waterCount > 0, minusLabel: t("water.remove", { unit }), plusLabel: t("water.add", { unit }) },
  });
  if (settings.showStands) {
    const goal = settings.standGoal || 8;
    todos.push({
      key: "stand",
      kind: "stand",
      emoji: "🧍",
      title: t("todo.stand", { n: goal }),
      done: standCount >= goal,
      sub: t("todo.standSub", { n: standCount, goal }),
      tone: "accent",
      onTap: () => addStandUp(1),
      counter: { onMinus: () => addStandUp(-1), canMinus: standCount > 0, minusLabel: t("stand.remove"), plusLabel: t("stand.add") },
    });
  }
  if (settings.showMood) {
    todos.push({
      key: "mood",
      kind: "mood",
      emoji: mood?.emoji ?? "🙂",
      title: t("todo.mood"),
      done: Boolean(mood),
      sub: mood ? t(MOOD_KEYS[mood.value - 1]) : null,
      onTap: () => scrollTo("checkin"),
    });
  }
  if (settings.showNotes) {
    todos.push({
      key: "note",
      kind: "note",
      emoji: "✍️",
      title: t("todo.note"),
      done: Boolean(note),
      sub: note || null,
      onTap: () => document.getElementById("day-line")?.focus(),
    });
  }
  const resting = away(today) ? [] : lists.habits.filter((h) => !isDue(scheduleOf(h), today));
  const notToday = resting.length
    ? t("todo.notToday", { list: resting.map((h) => `${h.emoji} ${displayName(h.name, lang)}`).join(lang === "ar" ? "، " : ", ") })
    : null;
  const closed = todos.filter((i) => i.done).length;

  return (
    <div className="stage space-y-4">
      <CountdownCard
        settings={settings}
        today={today}
        latestKg={latest?.weightKg}
        greeting={t(greetingKey(hourIn(settings.timezone || DEFAULT_TZ)))}
        dateLabel={formatDay(today, { weekday: "long", day: "numeric", month: "long" })}
        ring={<DayRing done={closed} total={todos.length} label={t(evening ? "close.evening" : "todo.title")} onDark />}
      />

      {away(today) && settings.awayUntil && (
        <Card>
          <CardTitle>{t("away.title")}</CardTitle>
          <p className="text-[15px] text-ink-2">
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

      {lists.habits.length === 0 && <p className="px-1 text-[15px] text-ink-2">{t("habits.empty")}</p>}

      <TodoList items={todos} nowHHMM={hhmmIn(settings.timezone || DEFAULT_TZ)} notToday={notToday} />

      <AppUpdateCard />
      <WatchCard today={today} />

      {settings.showNotes && <DayLine day={today} saved={notes?.get(today) ?? ""} />}

      {(settings.showMood || settings.showSleep) && (
        <CheckinCard
          today={today}
          mood={checkin.mood}
          sleep={checkin.sleep}
          sleepFromWatch={watchDay?.sleep != null && watchDay.sleep === checkin.sleep}
          showMood={settings.showMood}
          showSleep={settings.showSleep}
        />
      )}

      {settings.showMeals && <MealsCard today={today} meals={checkin.meals} />}

      <p className="px-2 pt-2 text-center text-sm text-ink-3">{line}</p>

      <WeightSheet open={weightOpen} onClose={() => setWeightOpen(false)} day={today} initialKg={todayWeight?.weightKg ?? latest?.weightKg ?? settings.startWeightKg} />
    </div>
  );
}
