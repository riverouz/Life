"use client";

import { useEffect, useState } from "react";
import { addWater, setDayNote, toggleHabit, updateSettings } from "@/lib/actions";
import { DEFAULT_TZ, formatDay, type Day } from "@/lib/dates";
import { EMPTY_DAYS, useDayCheckin, useDoneDays, useHabits, useNotes, useSettings, useToday, useWater, useWeights } from "@/lib/hooks";
import { celebrationFor } from "@/lib/celebrate";
import { agenda, isDue, scheduleOf } from "@/lib/schedule";
import { dayIsAway, habitStats } from "@/lib/streaks";
import { toast } from "@/lib/toast";
import { offerUndo } from "@/lib/undo";
import { Card, CardTitle, PageHeader, Skeleton, vibrate } from "../ui";
import { WeightSheet } from "../WeightSheet";
import { CheckinCard } from "./CheckinCard";
import { CloseDay } from "./CloseDay";
import { StandsCard } from "./StandsCard";
import { CountdownCard } from "./CountdownCard";
import { HabitRow } from "./HabitRow";
import { MealsCard } from "./MealsCard";
import { SupplementsCard } from "./SupplementsCard";
import { WaterCard } from "./WaterCard";

const LINES = [
  "Small steps still move you forward.",
  "You don't have to feel like it. Just tap one.",
  "Progress, not perfection.",
  "One tiny thing is enough to count today.",
  "Showing up beats being perfect.",
  "Future you says thanks.",
  "Easy wins first. Momentum does the rest.",
];

function DayLine({ day, saved }: { day: Day; saved: string }) {
  const [text, setText] = useState(saved);
  useEffect(() => setText(saved), [saved, day]);
  return (
    <label className="block px-1">
      <span className="text-sm font-semibold tracking-wide text-ink-2 uppercase">A line for today</span>
      <input
        value={text}
        maxLength={280}
        placeholder="One sentence. How the day went."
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
  const next = items.find((item) => !item.done);
  if (!next) return null;
  return (
    <button
      type="button"
      onClick={() => onToggle(next.id)}
      className="press flex min-h-12 w-full items-center gap-3 rounded-2xl border border-line bg-card px-3 text-left"
    >
      <span className="tabular w-12 font-semibold text-accent">{next.time}</span>
      <span className="min-w-0 flex-1 font-medium">
        <span className="text-ink-3">Up next · </span>
        {next.emoji} {next.name}
      </span>
    </button>
  );
}

function isEvening(tz: string) {
  const hour = Number(new Intl.DateTimeFormat("en-GB", { hour: "numeric", hourCycle: "h23", timeZone: tz }).format(new Date()));
  return hour >= 17 || hour < 5;
}

function closeItems(input: {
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
      label: "Habits",
      done: input.habitsTotal === 0 || habitsLeft === 0,
      detail: input.habitsTotal === 0 ? "None due" : habitsLeft === 0 ? "Done" : `${habitsLeft} left`,
      onOpen: input.onHabits,
    },
    {
      id: "water",
      label: "Water",
      done: input.waterCount >= input.waterGoal,
      detail: `${input.waterCount}/${input.waterGoal}`,
      onOpen: input.onWater,
    },
    {
      id: "weight",
      label: "Weight",
      done: input.weightKg != null,
      detail: input.weightKg != null ? `${input.weightKg.toFixed(1)} kg` : "Log",
      onOpen: input.onWeight,
    },
    {
      id: "line",
      label: "A line",
      done: input.hasNote,
      detail: input.hasNote ? "Written" : "Empty",
      onOpen: input.onNote,
    },
  ];
  if (input.sleepHours !== undefined) {
    items.push({
      id: "sleep",
      label: "Sleep",
      done: input.sleepHours != null,
      detail: input.sleepHours != null ? `${input.sleepHours} h` : "Log",
      onOpen: input.onSleep,
    });
  }
  return items;
}

function greeting(tz: string) {
  const h = Number(new Intl.DateTimeFormat("en-GB", { hour: "numeric", hourCycle: "h23", timeZone: tz }).format(new Date()));
  return h < 5 ? "Still up?" : h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

export function TodayScreen() {
  const today = useToday();
  const settings = useSettings();
  const lists = useHabits();
  const doneDays = useDoneDays();
  const weights = useWeights();
  const checkin = useDayCheckin(today);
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
  const line = LINES[Number(today.replaceAll("-", "")) % LINES.length];
  const todayWeight = weights.find((w) => w.day === today);
  const latest = weights.at(-1);

  const toggle = async (id: string, day: Day) => {
    vibrate();
    const wasDone = daysFor(id).has(day);
    const nowDone = await toggleHabit(id, day);
    const habit = lists.habits.find((h) => h.id === id);
    offerUndo(nowDone ? `Ticked ${habit?.name ?? "That habit"}` : `Cleared ${habit?.name ?? "That habit"}`, async () => {
      await toggleHabit(id, day);
    });
    if (wasDone || day !== today || !habit) return; // only cheer fresh ticks of real habits
    const after = new Set(daysFor(id)).add(day);
    const plan = scheduleOf(habit);
    const c = celebrationFor(habit, habitStats(after, habit.startDay, today, plan, away).current, doneCount + 1 === total, total);
    if (c) toast(c.emoji, c.text);
  };

  return (
    <div className="stage space-y-4">
      <PageHeader
        sub={formatDay(today, { weekday: "long", day: "numeric", month: "long" })}
        title={greeting(settings.timezone || DEFAULT_TZ)}
      />

      <CountdownCard settings={settings} today={today} latestKg={latest?.weightKg} />

      {away(today) && settings.awayUntil && (
        <Card>
          <CardTitle>Away</CardTitle>
          <p className="text-[15px] text-ink-2">
            Back on {formatDay(settings.awayUntil, { weekday: "long", day: "numeric", month: "long" })}. These days do not break a streak.
          </p>
          <button
            onClick={() => updateSettings({ awayFrom: null, awayUntil: null })}
            className="press mt-3 min-h-12 rounded-2xl bg-sunken px-5 font-semibold"
          >
            I&apos;m back
          </button>
        </Card>
      )}

      <CloseDay
        evening={isEvening(settings.timezone || DEFAULT_TZ)}
        items={closeItems({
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
            if (after !== before) offerUndo("Added a glass", async () => { await addWater(today, before - after); });
          },
          onWeight: () => setWeightOpen(true),
          onNote: () => document.getElementById("day-line")?.focus(),
          onSleep: () => document.getElementById("checkin")?.scrollIntoView({ behavior: "smooth", block: "start" }),
        })}
      />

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
          Today&apos;s habits
        </CardTitle>
        <p className="mb-3 text-[15px] text-ink-2">
          {lists.habits.length === 0
            ? "Add a habit in Settings to get started."
            : total === 0
              ? "Nothing due today."
              : doneCount === total
                ? "All done today. That's a real win."
                : "The outlined one is the next tap."}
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

      {settings.showNotes && <DayLine day={today} saved={notes?.get(today) ?? ""} />}

      {(settings.showMood || settings.showSleep) && (
        <CheckinCard
          today={today}
          mood={checkin.mood}
          sleep={checkin.sleep}
          showMood={settings.showMood}
          showSleep={settings.showSleep}
        />
      )}

      <WaterCard today={today} settings={settings} />

      {settings.showStands && <StandsCard today={today} goal={settings.standGoal || 8} />}

      {settings.showMeals && <MealsCard today={today} meals={checkin.meals} />}

      {settings.supplementsEnabled && lists.supplements.length > 0 && (
        <SupplementsCard items={lists.supplements} isDone={(id) => daysFor(id).has(today)} onToggle={(id) => toggle(id, today)} />
      )}

      <Card className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold tracking-wide text-ink-2 uppercase">Weight</h2>
          <p className="tabular text-lg font-semibold">
            {todayWeight ? `${todayWeight.weightKg.toFixed(1)} kg today ✓` : latest ? `Last: ${latest.weightKg.toFixed(1)} kg` : "Not logged yet"}
          </p>
        </div>
        <button
          onClick={() => setWeightOpen(true)}
          className="min-h-12 rounded-2xl bg-sunken px-5 font-semibold press"
        >
          {todayWeight ? "Edit" : "Log"}
        </button>
      </Card>

      <p className="px-2 pt-2 text-center text-sm text-ink-3">{line}</p>

      <WeightSheet open={weightOpen} onClose={() => setWeightOpen(false)} day={today} initialKg={todayWeight?.weightKg ?? latest?.weightKg ?? settings.startWeightKg} />
    </div>
  );
}
