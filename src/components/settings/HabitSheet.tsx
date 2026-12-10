"use client";

import { useState } from "react";
import { addHabit, HABIT_SUGGESTIONS, updateHabit } from "@/lib/actions";
import type { Habit, HabitKind } from "@/lib/db";
import { scheduleOf } from "@/lib/schedule";
import { Button, Sheet } from "../ui";

export type HabitSheetState = { mode: "add"; kind: HabitKind } | { mode: "edit"; habit: Habit } | null;

export function HabitSheet({ state, onClose, existing }: { state: HabitSheetState; onClose: () => void; existing: Habit[] }) {
  const title = !state ? "" : state.mode === "edit" ? "Edit" : state.kind === "supplement" ? "Add supplement" : "Add a habit";
  return (
    <Sheet open={!!state} onClose={onClose} title={title}>
      {state && <HabitForm key={state.mode === "edit" ? state.habit.id : state.kind} state={state} onDone={onClose} existing={existing} />}
    </Sheet>
  );
}

function HabitForm({ state, onDone, existing }: { state: NonNullable<HabitSheetState>; onDone: () => void; existing: Habit[] }) {
  const editing = state.mode === "edit" ? state.habit : null;
  const kind = editing?.kind ?? (state.mode === "add" ? state.kind : "habit");
  const [name, setName] = useState(editing?.name ?? "");
  const [emoji, setEmoji] = useState(editing?.emoji ?? (kind === "supplement" ? "💊" : "✅"));
  const saved = editing ? scheduleOf(editing) : null;
  const [remindAt, setRemindAt] = useState(saved?.remindAt ?? "");
  const [frequency, setFrequency] = useState<Habit["frequency"]>(saved?.frequency ?? "daily");
  const [everyN, setEveryN] = useState(saved?.frequency === "interval" ? saved.everyN : 2);
  const [days, setDays] = useState(saved?.frequency === "days" ? saved.days : "135");
  const taken = new Set(existing.map((h) => h.name.toLowerCase()));
  const suggestions = kind === "habit" ? HABIT_SUGGESTIONS.filter((s) => !taken.has(s.name.toLowerCase())) : [];

  const save = async () => {
    const n = name.trim();
    if (!n) return;
    if (frequency === "days" && days.length === 0) return;
    const schedule = {
      name: n,
      emoji: emoji.trim() || "✅",
      remindAt: remindAt || null,
      frequency,
      everyN: frequency === "interval" ? everyN : 1,
      days: frequency === "days" ? days : "0123456",
    };
    if (editing) await updateHabit(editing.id, schedule);
    else await addHabit({ ...schedule, kind });
    onDone();
  };

  return (
    <div className="space-y-5">
      {suggestions.length > 0 && (
        <div>
          <p className="mb-2 text-sm text-ink-2">One tap to add:</p>
          <div className="flex flex-wrap gap-2">
            {suggestions.map((s) => (
              <button
                key={s.name}
                onClick={async () => {
                  await addHabit(s);
                  onDone();
                }}
                className="min-h-11 rounded-full border border-line px-4 font-medium press"
              >
                {s.emoji} {s.name}
              </button>
            ))}
          </div>
          <p className="mt-4 mb-1 text-sm text-ink-2">Or make your own. Keep it tiny: “2 push-ups” beats “workout”.</p>
        </div>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
        className="space-y-3"
      >
        <div className="flex gap-2">
          <label className="w-20">
            <span className="sr-only">Emoji</span>
            <input
              value={emoji}
              onChange={(e) => setEmoji(e.target.value)}
              maxLength={4}
              className="min-h-14 w-full rounded-2xl border border-line bg-sunken text-center text-2xl"
            />
          </label>
          <label className="flex-1">
            <span className="sr-only">Name</span>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={kind === "supplement" ? "e.g. Vitamin D" : "e.g. Stretch for 2 minutes"}
              maxLength={80}
              className="min-h-14 w-full rounded-2xl border border-line bg-sunken px-4"
            />
          </label>
        </div>
        <label className="block">
          <span className="mb-1 block text-sm text-ink-2">Time</span>
          <input
            type="time"
            value={remindAt}
            onChange={(e) => setRemindAt(e.target.value)}
            className="min-h-12 w-full rounded-2xl border border-line bg-sunken px-4"
          />
          <span className="mt-1 block text-sm text-ink-3">Empty means no ping.</span>
        </label>
        <div className="flex flex-wrap gap-2">
          {(
            [
              ["daily", "Every day"],
              ["interval", "Every few days"],
              ["days", "Certain days"],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              aria-pressed={frequency === value}
              onClick={() => setFrequency(value)}
              className={`press min-h-11 rounded-full border px-4 text-sm font-semibold ${frequency === value ? "border-transparent bg-accent text-accent-ink" : "border-line"}`}
            >
              {label}
            </button>
          ))}
        </div>
        {frequency === "interval" && (
          <div className="flex items-center gap-2">
            <button type="button" aria-label="Fewer days" onClick={() => setEveryN((n) => Math.max(2, n - 1))} className="press grid size-11 place-items-center rounded-xl bg-sunken">
              −
            </button>
            <span className="tabular w-8 text-center text-lg font-bold">{everyN}</span>
            <button type="button" aria-label="More days" onClick={() => setEveryN((n) => Math.min(14, n + 1))} className="press grid size-11 place-items-center rounded-xl bg-sunken">
              +
            </button>
            <span className="text-sm text-ink-2">days</span>
          </div>
        )}
        {frequency === "days" && (
          <div className="flex gap-1" role="group" aria-label="Days">
            {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((label, index) => {
              const digit = String(index);
              const on = days.includes(digit);
              return (
                <button
                  key={label}
                  type="button"
                  aria-pressed={on}
                  onClick={() =>
                    setDays((current) => [...new Set(current.includes(digit) ? current.replace(digit, "") : current + digit)].sort().join(""))
                  }
                  className={`press grid h-11 flex-1 place-items-center rounded-xl text-xs font-semibold ${on ? "bg-accent text-accent-ink" : "bg-sunken text-ink-2"}`}
                >
                  {label.slice(0, 1)}
                </button>
              );
            })}
          </div>
        )}
        <Button type="submit" disabled={!name.trim() || (frequency === "days" && days.length === 0)} className="w-full">
          {editing ? "Save" : "Add"}
        </Button>
        {editing && (
          <Button
            type="button"
            variant="ghost"
            className="w-full"
            onClick={async () => {
              await updateHabit(editing.id, { archived: true });
              onDone();
            }}
          >
            Archive (keeps its history)
          </Button>
        )}
      </form>
    </div>
  );
}
