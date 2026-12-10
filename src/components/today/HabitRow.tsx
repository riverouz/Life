"use client";

import { useEffect, useRef, useState } from "react";
import type { Habit } from "@/lib/db";
import { displayName } from "@/lib/i18n";
import { formatSchedule } from "@/lib/schedule";
import { statusLine, type HabitStats } from "@/lib/streaks";
import { useI18n } from "@/lib/useI18n";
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
  lead = false,
  stats,
  onToggle,
}: {
  habit: Habit;
  done: boolean;
  /** The one tap that matters right now. */
  lead?: boolean;
  stats: HabitStats;
  onToggle: () => void;
}) {
  const { lang } = useI18n();
  const [burst, setBurst] = useState(false);
  const wasDone = useRef(done);
  useEffect(() => {
    if (done && !wasDone.current) {
      setBurst(true);
      const id = window.setTimeout(() => setBurst(false), 520);
      wasDone.current = true;
      return () => window.clearTimeout(id);
    }
    wasDone.current = done;
    setBurst(false);
  }, [done]);

  const schedule = formatSchedule(habit, lang);

  return (
    <li>
      <button
        onClick={onToggle}
        aria-pressed={done}
        className={`habit-row press flex min-h-[76px] w-full items-center gap-3 rounded-2xl px-3 py-2 text-start ${
          done ? "habit-done" : lead ? "habit-lead" : ""
        }${burst ? " habit-sweep" : ""}`}
      >
        <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-sunken text-2xl" aria-hidden>
          {habit.emoji}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[17px] leading-snug font-semibold">{displayName(habit.name, lang)}</span>
          {schedule && <span className="block text-sm text-ink-3">{schedule}</span>}
          <span className={`flex items-center gap-1.5 text-sm ${done ? "text-accent" : TONE[stats.status]}`}>
            {stats.status === "missed-once" && <span aria-hidden>↺</span>}
            {stats.status === "missed-twice" && <span aria-hidden>♡</span>}
            {stats.status === "done-today" && stats.current > 1 && <span aria-hidden>🔥</span>}
            {statusLine(stats, lang)}
          </span>
        </span>
        <span
          className={`mark grid size-11 shrink-0 place-items-center rounded-full border-2 ${
            done ? "border-accent bg-accent text-accent-ink" : "border-line text-transparent"
          }${burst ? " check-pop check-burst" : ""}`}
        >
          <Icon name="check" draw={done} className="size-6" />
        </span>
      </button>
    </li>
  );
}
