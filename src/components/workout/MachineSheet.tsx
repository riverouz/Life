"use client";

import { useState } from "react";
import { addMachine, MACHINE_SUGGESTIONS, updateMachine } from "@/lib/actions";
import type { Machine, MachineKind } from "@/lib/db";
import { displayName } from "@/lib/i18n";
import { useI18n } from "@/lib/useI18n";
import { Button, Sheet } from "../ui";

export type MachineSheetState = { mode: "add" } | { mode: "edit"; machine: Machine } | null;

export function MachineSheet({ state, onClose, existing }: { state: MachineSheetState; onClose: () => void; existing: Machine[] }) {
  const { t } = useI18n();
  return (
    <Sheet open={!!state} onClose={onClose} title={state?.mode === "edit" ? t("work.editMachine") : t("work.addMachine")}>
      {state && (
        <MachineForm key={state.mode === "edit" ? state.machine.id : "add"} state={state} existing={existing} onDone={onClose} />
      )}
    </Sheet>
  );
}

/** One-tap chips for kit you haven't added yet. Shared with the empty state. */
export function MachineSuggestions({ existing, onAdded }: { existing: Machine[]; onAdded?: () => void }) {
  const { lang } = useI18n();
  const taken = new Set(existing.map((m) => m.name.toLowerCase()));
  const left = MACHINE_SUGGESTIONS.filter((s) => !taken.has(s.name.toLowerCase()));
  if (!left.length) return null;
  return (
    <div className="grid grid-cols-2 gap-2">
      {left.map((s) => (
        <button
          key={s.name}
          onClick={async () => {
            await addMachine(s);
            onAdded?.();
          }}
          className="todo-row flex min-h-16 items-center gap-2 rounded-2xl px-3 text-start font-semibold press"
        >
          <span className="text-2xl" aria-hidden>
            {s.emoji}
          </span>
          <bdi>{displayName(s.name, lang)}</bdi>
        </button>
      ))}
    </div>
  );
}

function MachineForm({ state, existing, onDone }: { state: NonNullable<MachineSheetState>; existing: Machine[]; onDone: () => void }) {
  const editing = state.mode === "edit" ? state.machine : null;
  const [name, setName] = useState(editing?.name ?? "");
  const [emoji, setEmoji] = useState(editing?.emoji ?? "🏋️");
  const [kind, setKind] = useState<MachineKind>(editing?.kind ?? "strength");
  const { t } = useI18n();

  const save = async () => {
    const n = name.trim();
    if (!n) return;
    if (editing) await updateMachine(editing.id, { name: n, emoji: emoji.trim() || "🏋️", kind });
    else await addMachine({ name: n, emoji, kind });
    onDone();
  };

  return (
    <div className="space-y-5">
      {!editing && (
        <div>
          <p className="mb-2 text-sm text-ink-2">{t("mach.oneTap")}</p>
          <MachineSuggestions existing={existing} onAdded={onDone} />
          <p className="mt-4 mb-1 text-sm text-ink-2">{t("mach.own")}</p>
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
            <span className="sr-only">{t("a11y.emoji")}</span>
            <input
              value={emoji}
              onChange={(e) => setEmoji(e.target.value)}
              maxLength={4}
              className="min-h-14 w-full rounded-2xl border border-line bg-sunken text-center text-2xl"
            />
          </label>
          <label className="flex-1">
            <span className="sr-only">{t("mach.name")}</span>
            <input dir="auto"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t("mach.ph")}
              maxLength={60}
              className="min-h-14 w-full rounded-2xl border border-line bg-sunken px-4"
            />
          </label>
        </div>
        <div className="flex rounded-xl bg-sunken p-1" role="radiogroup" aria-label={t("mach.type")}>
          {(["strength", "cardio"] as const).map((k) => (
            <button
              key={k}
              type="button"
              role="radio"
              aria-checked={kind === k}
              onClick={() => setKind(k)}
              className={`min-h-11 flex-1 rounded-lg text-sm font-semibold ${kind === k ? "bg-card text-ink shadow-sm" : "text-ink-2"}`}
            >
              {k === "strength" ? t("mach.strength") : t("mach.cardio")}
            </button>
          ))}
        </div>
        <Button type="submit" disabled={!name.trim()} className="w-full">
          {editing ? t("mach.save") : t("mach.add")}
        </Button>
        {editing && (
          <Button
            type="button"
            variant="ghost"
            className="w-full"
            onClick={async () => {
              await updateMachine(editing.id, { archived: true });
              onDone();
            }}
          >
            {t("mach.remove")}
          </Button>
        )}
      </form>
    </div>
  );
}
