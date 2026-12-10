"use client";

import { useEffect, useState } from "react";
import { addWater, setDayNote, toggleHabit, updateSettings } from "@/lib/actions";
import { DEFAULT_TZ, formatDay, type Day } from "@/lib/dates";
import { EMPTY_DAYS, useDayCheckin, useDoneDays, useHabits, useImported, useNotes, useSettings, useToday, useWater, useWeights } from "@/lib/hooks";
import { celebrationFor } from "@/lib/celebrate";
import { agenda, isDue, scheduleOf } from "@/lib/schedule";
import { dayIsAway, habitStats } from "@/lib/streaks";
import { displayName, greetingKey, type Key } from "@/lib/i18n";
import { toast } from "@/lib/toast";
import { offerUndo } from "@/lib/undo";
import { useI18n } from "@/lib/useI18n";
import { Card, CardTitle, Skeleton, vibrate } from "../ui";
import { WeightSheet } from "../WeightSheet";
import { CheckinCard } from "./CheckinCard";
import { CloseDay } from "./CloseDay";
import { StandsCard } from "./StandsCard";
import { AppUpdateCard } from "./AppUpdateCard";
import { WatchCard } from "./WatchCard";
import { CountdownCard } from "./CountdownCard";
import { DayRing } from "./DayRing";
import { HabitRow } from "./HabitRow";
import { MealsCard } from "./MealsCard";
import { SupplementsCard } from "./SupplementsCard";
import { WaterCard } from "./WaterCard";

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

function UpNext({
  items,
  onToggle,
}: {
  items: { id: string; emoji: string; name: string; time: string; done: boolean }[];
  onToggle: (id: string) => void;
}) {
  const { lang, t } = useI18n();
  const next = items.find((item) => !item.done);
  if (!next) return null;
  return (
    <button
      type="button"
      onClick={() => onToggle(next.id)}
      className="press lift flex min-h-14 w-full items-center gap-3 rounded-2xl border border-line bg-card px-3 text-start"
    >
      <span className="tabular w-12 font-semibold text-accent">{next.time}</span>
      <span className="min-w-0 flex-1 font-medium">
        <span className="text-ink-3">{t("up.prefix")}</span>
        {next.emoji} {displayName(next.name, lang)}
      </span>
    </button>
  );
}

function isEvening(tz: string) {
  const hour = Number(new Intl.DateTimeFormat("en-GB", { hour: "numeric", hourCycle: "h23", timeZone: tz }).format(new Date()));
  return hour >= 17 || hour < 5;
}

function closeItems(input: {
  tr: (key: Key, vars?: Record<string, string | number>) => string;
  habitsDone: number;
  habitsTotal: number;
  waterCount: number;
  waterGoal: number;
  waterUnit: string;
  weightKg: number | null;
  hasNote: boolean;
  sleepHours: number | null | undefined;
  onHabits: () => void;
  onWater: () => void;
  onWeight: () => void;
  onNote: () => void;
  onSleep: () => void;
}) {
  const habitsLeft = Math.max(0, input.habitsTotal - input.habitsDone);
  const items = [
    {
      id: "habits",
      label: input.tr("close.habits"),
      done: input.habitsTotal === 0 || habitsLeft === 0,
      detail: input.habitsTotal === 0 ? input.tr("close.noneDue") : habitsLeft === 0 ? input.tr("close.done") : input.tr("close.left", { n: habitsLeft }),
      onOpen: input.onHabits,
    },
    {
      id: "water",
      label: input.tr("close.water"),
      done: input.waterCount >= input.waterGoal,
      detail: `${input.waterCount}/${input.waterGoal}`,
      onOpen: input.onWater,
    },
    {
      id: "weight",
      label: input.tr("close.weight"),
      done: input.weightKg != null,
      detail: input.weightKg != null ? `${input.weightKg.toFixed(1)} kg` : input.tr("close.log"),
      onOpen: input.onWeight,
    },
    {
      id: "line",
      label: input.tr("close.note"),
      done: input.hasNote,
      detail: input.hasNote ? input.tr("close.done") : input.tr("close.empty"),
      onOpen: input.onNote,
    },
  ];
  if (input.sleepHours !== undefined) {
    items.push({
      id: "sleep",
      label: input.tr("close.sleep"),
      done: input.sleepHours != null,
      detail: input.sleepHours != null ? `${input.sleepHours} h` : input.tr("close.log"),
      onOpen: input.onSleep,
    });
  }
  return items;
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
  const next = dueHabits.find((h) => !daysFor(h.id).has(today));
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
  const items = closeItems({
    tr: t,
    habitsDone: doneCount,
    habitsTotal: total,
    waterCount: water?.count ?? 0,
    waterGoal: settings.waterGoal,
    waterUnit: settings.waterUnit,
    weightKg: todayWeight?.weightKg ?? null,
    hasNote: Boolean(notes?.get(today)),
    sleepHours: settings.showSleep ? checkin.sleep : undefined,
    onHabits: () => document.getElementById("habits")?.scrollIntoView({ behavior: "smooth", block: "start" }),
    onWater: async () => {
      const before = water?.count ?? 0;
      const after = await addWater(today, 1);
      if (after !== before) offerUndo(t("undo.glass"), async () => { await addWater(today, before - after); });
    },
    onWeight: () => setWeightOpen(true),
    onNote: () => document.getElementById("day-line")?.focus(),
    onSleep: () => document.getElementById("checkin")?.scrollIntoView({ behavior: "smooth", block: "start" }),
  });
  const closed = items.filter((item) => item.done).length;

  return (
    <div className="stage space-y-4">
      <CountdownCard
        settings={settings}
        today={today}
        latestKg={latest?.weightKg}
        greeting={t(greetingKey(hourIn(settings.timezone || DEFAULT_TZ)))}
        dateLabel={formatDay(today, { weekday: "long", day: "numeric", month: "long" })}
        ring={<DayRing done={closed} total={items.length} label={t(evening ? "close.evening" : "close.now")} onDark />}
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

      <CloseDay items={items} title={t(evening ? "close.evening" : "close.now")} />

      <UpNext
        items={agenda(lists.habits, today, (id) => daysFor(id).has(today)).filter((item) => item.id !== next?.id)}
        onToggle={(id) => toggle(id, today)}
      />

      <Card id="habits">
        <CardTitle
          right={
            <span className="tabular text-sm font-semibold text-ink-2">
              {doneCount}/{total}
            </span>
          }
        >
          {t("habits.title")}
        </CardTitle>
        <p className="mb-3 text-[15px] text-ink-2">
          {lists.habits.length === 0
            ? t("habits.empty")
            : total === 0
              ? t("habits.none")
              : doneCount === total
                ? t("habits.all")
                : t("habits.next")}
        </p>
        <ul className="space-y-2">
          {lists.habits.map((h) => {
            const due = isDue(scheduleOf(h), today);
            const done = daysFor(h.id).has(today);
            return (
              <HabitRow
                key={h.id}
                habit={h}
                done={done}
                lead={Boolean(next && h.id === next.id && due && !done)}
                stats={habitStats(daysFor(h.id), h.startDay, today, scheduleOf(h), away)}
                onToggle={() => toggle(h.id, today)}
              />
            );
          })}
        </ul>
      </Card>

      <div className="grid grid-cols-1 gap-3">
        <WaterCard today={today} settings={settings} />
        <div className={`grid gap-3 ${settings.showStands ? "grid-cols-2" : "grid-cols-1"}`}>
          {settings.showStands && <StandsCard today={today} goal={settings.standGoal || 8} compact />}
          <button
            type="button"
            onClick={() => setWeightOpen(true)}
            className="press lift flex min-h-28 flex-col items-start justify-between rounded-3xl border border-line bg-card p-4 text-start"
          >
            <span className="text-sm font-semibold tracking-wide text-ink-2 uppercase">{t("today.weight")}</span>
            <span className="tabular text-lg font-bold">
              {todayWeight ? t("today.weightNow", { n: todayWeight.weightKg.toFixed(1) }) : latest ? t("today.weightLast", { n: latest.weightKg.toFixed(1) }) : t("today.weightNone")}
            </span>
            <span className="text-sm font-semibold text-accent">{todayWeight ? t("today.edit") : t("today.log")}</span>
          </button>
        </div>
      </div>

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

      {settings.supplementsEnabled && lists.supplements.length > 0 && (
        <SupplementsCard items={lists.supplements} isDone={(id) => daysFor(id).has(today)} onToggle={(id) => toggle(id, today)} />
      )}

      <p className="px-2 pt-2 text-center text-sm text-ink-3">{line}</p>

      <WeightSheet open={weightOpen} onClose={() => setWeightOpen(false)} day={today} initialKg={todayWeight?.weightKg ?? latest?.weightKg ?? settings.startWeightKg} />
    </div>
  );
}
