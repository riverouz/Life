"use client";

import { useState } from "react";
import { addHabit, HABIT_SUGGESTIONS, updateHabit } from "@/lib/actions";
import type { Habit, HabitKind } from "@/lib/db";
import { formatDay } from "@/lib/dates";
import { displayName } from "@/lib/i18n";
import { scheduleOf } from "@/lib/schedule";
import { useI18n } from "@/lib/useI18n";
import { Button, Sheet } from "../ui";

export type HabitSheetState = { mode: "add"; kind: HabitKind } | { mode: "edit"; habit: Habit } | null;

export function HabitSheet({ state, onClose, existing }: { state: HabitSheetState; onClose: () => void; existing: Habit[] }) {
  const { t } = useI18n();
  const title = !state ? "" : state.mode === "edit" ? t("hs.edit") : state.kind === "supplement" ? t("hs.addSupp") : t("hs.addHabit");
  return (
    <Sheet open={!!state} onClose={onClose} title={title}>
      {state && <HabitForm key={state.mode === "edit" ? state.habit.id : state.kind} state={state} onDone={onClose} existing={existing} />}
    </Sheet>
  );
}

function HabitForm({ state, onDone, existing }: { state: NonNullable<HabitSheetState>; onDone: () => void; existing: Habit[] }) {
  const { t, lang } = useI18n();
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
          <p className="mb-2 text-sm text-ink-2">{t("hs.oneTap")}</p>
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
                {s.emoji} <bdi>{displayName(s.name, lang)}</bdi>
              </button>
            ))}
          </div>
          <p className="mt-4 mb-1 text-sm text-ink-2">{t("hs.own")}</p>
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
            <span className="sr-only">{t("hs.emoji")}</span>
            <input
              value={emoji}
              onChange={(e) => setEmoji(e.target.value)}
              maxLength={4}
              className="min-h-14 w-full rounded-2xl border border-line bg-sunken text-center text-2xl"
            />
          </label>
          <label className="flex-1">
            <span className="sr-only">{t("hs.name")}</span>
            <input dir="auto"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={kind === "supplement" ? t("hs.phSupp") : t("hs.phHabit")}
              maxLength={80}
              className="min-h-14 w-full rounded-2xl border border-line bg-sunken px-4"
            />
          </label>
        </div>
        <label className="block">
          <span className="mb-1 block text-sm text-ink-2">{t("hs.time")}</span>
          <input
            type="time"
            value={remindAt}
            onChange={(e) => setRemindAt(e.target.value)}
            className="min-h-12 w-full rounded-2xl border border-line bg-sunken px-4"
          />
          <span className="mt-1 block text-sm text-ink-3">{t("hs.noPing")}</span>
        </label>
        <div className="flex flex-wrap gap-2">
          {(
            [
              ["daily", t("hs.daily")],
              ["interval", t("hs.interval")],
              ["days", t("hs.days")],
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
            <button type="button" aria-label={t("hs.fewer")} onClick={() => setEveryN((n) => Math.max(2, n - 1))} className="press grid size-11 place-items-center rounded-xl bg-sunken">
              −
            </button>
            <span className="tabular w-8 text-center text-lg font-bold">{everyN}</span>
            <button type="button" aria-label={t("hs.more")} onClick={() => setEveryN((n) => Math.min(14, n + 1))} className="press grid size-11 place-items-center rounded-xl bg-sunken">
              +
            </button>
            <span className="text-sm text-ink-2">{t("hs.daysUnit")}</span>
          </div>
        )}
        {frequency === "days" && (
          <div className="flex gap-1" role="group" aria-label={t("hs.days")}>
            {["2026-12-13", "2026-12-14", "2026-12-15", "2026-12-16", "2026-12-17", "2026-12-18", "2026-12-19"].map((sample, index) => {
              const label = formatDay(sample, { weekday: "short" });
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
                  {lang === "ar" ? label.replace("ال", "").slice(0, 2) : label.slice(0, 1)}
                </button>
              );
            })}
          </div>
        )}
        <Button type="submit" disabled={!name.trim() || (frequency === "days" && days.length === 0)} className="w-full">
          {editing ? t("hs.save") : t("hs.add")}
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
            {t("hs.archive")}
          </Button>
        )}
      </form>
    </div>
  );
}
