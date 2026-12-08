"use client";

import { useState } from "react";
import { addHabit, HABIT_SUGGESTIONS, updateHabit } from "@/lib/actions";
import type { Habit, HabitKind } from "@/lib/db";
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
  const taken = new Set(existing.map((h) => h.name.toLowerCase()));
  const suggestions = kind === "habit" ? HABIT_SUGGESTIONS.filter((s) => !taken.has(s.name.toLowerCase())) : [];

  const save = async () => {
    const n = name.trim();
    if (!n) return;
    if (editing) await updateHabit(editing.id, { name: n, emoji: emoji.trim() || "✅" });
    else await addHabit({ name: n, emoji: emoji.trim(), kind });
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
                className="min-h-11 rounded-full border border-line px-4 font-medium active:scale-95"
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
        <Button type="submit" disabled={!name.trim()} className="w-full">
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
