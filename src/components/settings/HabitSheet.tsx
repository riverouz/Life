"use client";

import { useState } from "react";
import { addHabit, updateHabit } from "@/lib/actions";
import type { Frequency, Habit, HabitKind } from "@/lib/db";
import { Button, Sheet } from "../ui";

export type HabitSheetState = { mode: "add"; kind: HabitKind } | { mode: "edit"; habit: Habit } | null;

const DAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function HabitSheet({ state, onClose }: { state: HabitSheetState; onClose: () => void }) {
  const title = !state ? "" : state.mode === "edit" ? "Edit" : "Add something";
  return (
    <Sheet open={!!state} onClose={onClose} title={title}>
      {state && <HabitForm key={state.mode === "edit" ? state.habit.id : state.kind} state={state} onDone={onClose} />}
    </Sheet>
  );
}

function HabitForm({ state, onDone }: { state: NonNullable<HabitSheetState>; onDone: () => void }) {
  const editing = state.mode === "edit" ? state.habit : null;
  const kind = editing?.kind ?? (state.mode === "add" ? state.kind : "habit");
  const [name, setName] = useState(editing?.name ?? "");
  const [emoji, setEmoji] = useState(editing?.emoji ?? (kind === "supplement" ? "💊" : "✅"));
  const [remindAt, setRemindAt] = useState(editing?.remindAt ?? "");
  const [frequency, setFrequency] = useState<Frequency>(editing?.frequency ?? "daily");
  const [everyN, setEveryN] = useState(editing?.frequency === "interval" ? editing.everyN : 2);
  const [days, setDays] = useState(editing?.frequency === "days" ? editing.days : "135");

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

  const toggleDay = (digit: string) => {
    setDays((current) => {
      const next = current.includes(digit) ? current.replace(digit, "") : `${current}${digit}`;
      return [...new Set(next)].sort().join("");
    });
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
      className="space-y-4"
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
            placeholder="Name it yourself"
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
        <span className="mt-1 block text-sm text-ink-3">Leave it empty and this one never pings.</span>
      </label>

      <fieldset>
        <legend className="mb-2 text-sm text-ink-2">How often</legend>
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
              className={`min-h-11 rounded-full border px-4 font-semibold ${
                frequency === value ? "border-transparent bg-ink text-bg" : "border-line"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </fieldset>

      {frequency === "interval" && (
        <label className="flex items-center justify-between gap-3">
          <span className="font-medium">Every</span>
          <span className="flex items-center gap-2">
            <button type="button" aria-label="Fewer days" onClick={() => setEveryN((n) => Math.max(2, n - 1))} className="grid size-11 place-items-center rounded-xl bg-sunken text-xl">
              −
            </button>
            <span className="tabular w-8 text-center text-lg font-bold">{everyN}</span>
            <button type="button" aria-label="More days" onClick={() => setEveryN((n) => Math.min(14, n + 1))} className="grid size-11 place-items-center rounded-xl bg-sunken text-xl">
              +
            </button>
            <span className="text-sm text-ink-2">days</span>
          </span>
        </label>
      )}

      {frequency === "days" && (
        <div className="flex justify-between gap-1" role="group" aria-label="Days">
          {DAY_LABELS.map((label, index) => {
            const digit = String(index);
            const on = days.includes(digit);
            return (
              <button
                key={label}
                type="button"
                aria-pressed={on}
                onClick={() => toggleDay(digit)}
                className={`grid h-11 flex-1 place-items-center rounded-xl text-xs font-semibold ${on ? "bg-accent text-accent-ink" : "bg-sunken text-ink-2"}`}
              >
                {label}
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
  );
}
