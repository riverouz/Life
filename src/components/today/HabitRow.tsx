"use client";

import type { Habit } from "@/lib/db";
import { formatSchedule } from "@/lib/schedule";
import { statusLine, type HabitStats } from "@/lib/streaks";
import { Icon } from "../Icon";

const TONE: Record<HabitStats["status"], string> = {
  "done-today": "text-accent",
  new: "text-ink-2",
  "on-track": "text-ink-2",
  "missed-once": "text-warm",
  "missed-twice": "text-rose",
  rest: "text-ink-3",
};

export function HabitRow({
  habit,
  done,
  stats,
  onToggle,
}: {
  habit: Habit;
  done: boolean;
  stats: HabitStats;
  onToggle: () => void;
}) {
  return (
    <li>
      <button
        onClick={onToggle}
        aria-pressed={done}
        className={`flex min-h-[72px] w-full items-center gap-3 rounded-2xl border px-3 py-2 text-left transition active:scale-[0.98] ${
          done ? "border-transparent bg-accent-soft" : "border-line bg-card"
        }`}
      >
        <span className="grid size-11 shrink-0 place-items-center rounded-full bg-sunken text-2xl" aria-hidden>
          {habit.emoji}
        </span>
        <span className="min-w-0 flex-1">
          <span className={`block text-[17px] leading-snug font-semibold ${done ? "text-ink" : ""}`}>{habit.name}</span>
          {formatSchedule(habit) && <span className="block text-sm text-ink-3">{formatSchedule(habit)}</span>}
          <span className={`flex items-center gap-1.5 text-sm ${TONE[stats.status]}`}>
            {stats.status === "missed-once" && <span aria-hidden>↺</span>}
            {stats.status === "missed-twice" && <span aria-hidden>♡</span>}
            {stats.status === "done-today" && stats.current > 1 && <span aria-hidden>🔥</span>}
            {statusLine(stats)}
          </span>
        </span>
        <span
          key={String(done)}
          className={`grid size-10 shrink-0 place-items-center rounded-full border-2 ${
            done ? "animate-pop border-accent bg-accent text-accent-ink" : "border-line text-transparent"
          }`}
        >
          <Icon name="check" className="size-6" />
        </span>
      </button>
    </li>
  );
}
