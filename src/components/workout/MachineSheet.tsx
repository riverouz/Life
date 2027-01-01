"use client";

import { useState } from "react";
import { addMachine, MACHINE_SUGGESTIONS, updateMachine } from "@/lib/actions";
import type { Machine, MachineKind } from "@/lib/db";
import { fold } from "@/lib/duo/chat";
import { vibrate } from "@/lib/haptics";
import { displayName } from "@/lib/i18n";
import { offerUndo } from "@/lib/undo";
import { useI18n } from "@/lib/useI18n";
import { nextTabId } from "../Segments";
import { Button, Sheet } from "../ui";
import { Kit } from "./Kit";

export function filterMachineSuggestions<T extends { name: string; kind: MachineKind }>(
  items: readonly T[],
  query: string,
  kindFilter: "all" | MachineKind,
  lang: "en" | "ar",
): T[] {
  const needle = fold(query.trim()).text;
  return items.filter((s) => {
    if (kindFilter !== "all" && s.kind !== kindFilter) return false;
    if (!needle) return true;
    return fold(displayName(s.name, lang)).text.includes(needle) || fold(s.name).text.includes(needle);
  });
}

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
  const { t, lang } = useI18n();
  const [q, setQ] = useState("");
  const [kindFilter, setKindFilter] = useState<"all" | MachineKind>("all");
  const taken = new Set(existing.map((m) => m.name.toLowerCase()));
  const left = MACHINE_SUGGESTIONS.filter((s) => !taken.has(s.name.toLowerCase()));
  if (!left.length) return null;
  const shown = filterMachineSuggestions(left, q, kindFilter, lang);
  return (
    <div className="space-y-2.5">
      {left.length >= 4 && (
        <div className="space-y-2">
          <input
            className="u-field"
            type="search"
            dir="auto"
            value={q}
            placeholder={lang === "ar" ? "ابحث بالأجهزة…" : "Search machines…"}
            aria-label={lang === "ar" ? "ابحث بالأجهزة" : "Search machines"}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape" && q) {
                e.preventDefault();
                e.stopPropagation();
                setQ("");
              }
            }}
          />
          <div className="st-tools-strip no-scrollbar" role="group" aria-label={t("mach.type")}>
            {([
              ["all", lang === "ar" ? "الكل" : "All"],
              ["strength", t("mach.strength")],
              ["cardio", t("mach.cardio")],
            ] as const).map(([id, label]) => (
              <button
                key={id}
                type="button"
                className="st-chip-btn"
                data-paper
                aria-pressed={kindFilter === id}
                onClick={() => { vibrate("tick"); setKindFilter(id); }}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      )}
      {shown.length > 0 ? (
        <div className="grid grid-cols-2 gap-2">
          {shown.map((s) => (
            <button
              key={s.name}
              onClick={async () => {
                await addMachine(s);
                onAdded?.();
              }}
              className="todo-row st-paper flex min-h-16 items-center gap-2 rounded-2xl px-3 text-start font-semibold press"
              data-paper
            >
              <Kit emoji={s.emoji} size={32} />
              <bdi>{displayName(s.name, lang)}</bdi>
            </button>
          ))}
        </div>
      ) : (
        <p className="text-center text-sm text-ink-3">{lang === "ar" ? "ماكو أجهزة مطابقة" : "No matching machines"}</p>
      )}
    </div>
  );
}

const MACHINE_KINDS = ["strength", "cardio"] as const;

function MachineForm({ state, existing, onDone }: { state: NonNullable<MachineSheetState>; existing: Machine[]; onDone: () => void }) {
  const editing = state.mode === "edit" ? state.machine : null;
  const [name, setName] = useState(editing?.name ?? "");
  const [emoji, setEmoji] = useState(editing?.emoji ?? "🏋️");
  const [kind, setKind] = useState<MachineKind>(editing?.kind ?? "strength");
  const { t, lang } = useI18n();

  const save = async () => {
    const n = name.trim();
    if (!n) return;
    if (editing) await updateMachine(editing.id, { name: n, emoji: emoji.trim() || "🏋️", kind });
    else await addMachine({ name: n, emoji: emoji.trim() || "🏋️", kind });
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
        <div
          className="flex rounded-xl bg-sunken p-1"
          role="radiogroup"
          aria-label={t("mach.type")}
          onKeyDown={(e) => {
            const next = nextTabId(MACHINE_KINDS, kind, e.key, lang === "ar");
            if (!next || next === kind) return;
            e.preventDefault();
            vibrate("tick");
            setKind(next);
            e.currentTarget.querySelectorAll<HTMLButtonElement>('[role="radio"]')[MACHINE_KINDS.indexOf(next)]?.focus();
          }}
        >
          {MACHINE_KINDS.map((k) => (
            <button
              key={k}
              type="button"
              data-paper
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
              vibrate("off");
              await updateMachine(editing.id, { archived: true });
              offerUndo(displayName(editing.name, lang), () => updateMachine(editing.id, { archived: false }));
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
