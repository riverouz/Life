"use client";

import { useEffect, useState } from "react";
import { setDayNote, toggleHabit } from "@/lib/actions";
import { DEFAULT_TZ, formatDay, type Day } from "@/lib/dates";
import { EMPTY_DAYS, useDayCheckin, useDoneDays, useHabits, useNotes, useSettings, useToday, useWeights } from "@/lib/hooks";
import { celebrationFor } from "@/lib/celebrate";
import { agenda, isDue, scheduleOf } from "@/lib/schedule";
import { habitStats } from "@/lib/streaks";
import { toast } from "@/lib/toast";
import { Card, CardTitle, PageHeader, Skeleton, vibrate } from "../ui";
import { WeightSheet } from "../WeightSheet";
import { CheckinCard } from "./CheckinCard";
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
    <Card>
      <label className="block">
        <span className="text-sm font-semibold tracking-wide text-ink-2 uppercase">A line for today</span>
        <input
          value={text}
          maxLength={280}
          placeholder="One sentence. How the day went."
          onChange={(e) => setText(e.target.value)}
          onBlur={() => {
            if (text.trim() !== saved) void setDayNote(day, text);
          }}
          className="mt-2 min-h-12 w-full rounded-2xl bg-sunken px-4 text-base outline-none"
        />
      </label>
    </Card>
  );
}

function UpNext({
  items,
  onToggle,
}: {
  items: { id: string; emoji: string; name: string; time: string; done: boolean }[];
  onToggle: (id: string) => void;
}) {
  if (items.length === 0) return null;
  return (
    <Card>
      <CardTitle>Up next</CardTitle>
      <ul className="space-y-1">
        {items.map((item) => (
          <li key={item.id}>
            <button
              type="button"
              onClick={() => onToggle(item.id)}
              aria-pressed={item.done}
              className="flex min-h-12 w-full items-center gap-3 text-left"
            >
              <span className={`tabular w-12 font-semibold ${item.done ? "text-ink-3 line-through" : ""}`}>{item.time}</span>
              <span className={item.done ? "text-ink-3" : "font-medium"}>
                {item.emoji} {item.name}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </Card>
  );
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

  const daysFor = (id: string) => doneDays.get(id) ?? EMPTY_DAYS;
  const dueHabits = lists.habits.filter((h) => isDue(scheduleOf(h), today));
  const doneCount = dueHabits.filter((h) => daysFor(h.id).has(today)).length;
  const total = dueHabits.length;
  const next = dueHabits.find((h) => !daysFor(h.id).has(today));
  const line = LINES[Number(today.replaceAll("-", "")) % LINES.length];
  const todayWeight = weights.find((w) => w.day === today);
  const latest = weights.at(-1);

  const toggle = async (id: string, day: Day) => {
    vibrate();
    const wasDone = daysFor(id).has(day);
    await toggleHabit(id, day);
    const habit = lists.habits.find((h) => h.id === id);
    if (wasDone || day !== today || !habit) return; // only cheer fresh ticks of real habits
    const after = new Set(daysFor(id)).add(day);
    const plan = scheduleOf(habit);
    const c = celebrationFor(habit, habitStats(after, habit.startDay, today, plan).current, doneCount + 1 === total, total);
    if (c) toast(c.emoji, c.text);
  };

  return (
    <div className="space-y-4">
      <PageHeader
        sub={formatDay(today, { weekday: "long", day: "numeric", month: "long" })}
        title={greeting(settings.timezone || DEFAULT_TZ)}
      />

      <CountdownCard settings={settings} today={today} latestKg={latest?.weightKg} />

      <UpNext
        items={agenda(lists.habits, today, (id) => daysFor(id).has(today))}
        onToggle={(id) => toggle(id, today)}
      />

      <Card>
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
                ? "All done today. That's a real win. 🎉"
                : doneCount === 0
                  ? `Start tiny: ${next!.emoji} ${next!.name}. Just that one.`
                  : `Nice. Next tiny thing: ${next!.emoji} ${next!.name}.`}
        </p>
        <ul className="space-y-2">
          {lists.habits.map((h) => (
            <HabitRow
              key={h.id}
              habit={h}
              done={daysFor(h.id).has(today)}
              stats={habitStats(daysFor(h.id), h.startDay, today, scheduleOf(h))}
              onToggle={() => toggle(h.id, today)}
            />
          ))}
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
          className="min-h-12 rounded-2xl bg-sunken px-5 font-semibold active:scale-[0.97]"
        >
          {todayWeight ? "Edit" : "Log"}
        </button>
      </Card>

      <p className="px-2 pt-2 text-center text-sm text-ink-3">{line}</p>

      <WeightSheet open={weightOpen} onClose={() => setWeightOpen(false)} day={today} initialKg={todayWeight?.weightKg ?? latest?.weightKg ?? settings.startWeightKg} />
    </div>
  );
}
