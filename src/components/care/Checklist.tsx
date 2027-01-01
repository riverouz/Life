"use client";

import { useDraft } from "@/lib/drafts";
import { useState } from "react";
import { cutPlan } from "@/lib/bigDay";
import { CHECK_ID, CHECK_KIND, checklistRows, cleanCheckState, dueIn, progress, type CheckState, type Row } from "@/lib/checklist";
import { addDays, daysBetween, formatDay, type Day } from "@/lib/dates";
import { putEntry } from "@/lib/entries";
import { vibrate } from "@/lib/haptics";
import { useEntries, usePrefs } from "@/lib/hooks";
import type { Key } from "@/lib/i18n";
import { fittingsOf } from "@/lib/suit";
import { offerUndo } from "@/lib/undo";
import { useI18n } from "@/lib/useI18n";
import { Button } from "../ui";
import { Icon } from "../Icon";

/** The wedding to-do list in Plan > Wedding, dated back from the big day. */
export function ChecklistCard({ today, wedding }: { today: Day; wedding: Day }) {
  const { t, lang } = useI18n();
  const prefs = usePrefs();
  const saved = useEntries(CHECK_KIND);
  const suit = useEntries("suit");
  const [showDone, setShowDone] = useState(false);
  const [title, setTitle] = useDraft("checklist");
  const [day, setDay] = useState<Day>(() => addDays(today, 7));
  if (!saved || !suit) return null;
  const state = cleanCheckState(saved.find((e) => e.id === CHECK_ID)?.data);
  const left = daysBetween(today, wedding);
  const role = prefs.role;
  const linked = [
    ...(role === "groom"
      ? cutPlan(left, wedding, prefs.groomOff).map((c) => ({ id: `cut-${c.day}`, emoji: c.kind === "beard" ? "🧔" : "💈", from: c.kind, day: c.day }))
      : []),
    ...fittingsOf(suit).filter((f) => f.day >= today).map((f) => ({ id: `fit-${f.id}`, emoji: role === "bride" ? "👗" : "🤵", from: "fitting" as const, day: f.day })),
  ];
  const rows = checklistRows(wedding, role, state, linked);
  const { done, total } = progress(rows);
  const pct = total ? Math.round((done / total) * 100) : 0;
  const save = (next: CheckState) => putEntry({ id: CHECK_ID, kind: CHECK_KIND, day: null, data: next as unknown as Record<string, unknown> });
  const toggle = (id: string) => {
    vibrate("tick");
    const on = state.done.includes(id);
    void save({ ...state, done: on ? state.done.filter((x) => x !== id) : [...state.done, id] });
  };
  const removeCustom = (id: string, itemTitle: string) => {
    const prev = state;
    vibrate("off");
    void save({ ...state, custom: state.custom.filter((c) => c.id !== id), done: state.done.filter((x) => x !== id) });
    offerUndo(itemTitle, async () => { await save(prev); });
  };
  const open = rows.filter((r) => r.kind === "linked" || !r.done);
  const finished = rows.filter((r) => r.kind !== "linked" && r.done);

  const label = (r: Row) =>
    r.kind === "custom" ? r.title : r.kind === "item" ? t(`ck.${r.id}` as Key) : t(r.from === "fitting" ? (role === "bride" ? "ck.l.dress" : "ck.l.suit") : r.from === "beard" ? "ck.l.beard" : r.from === "lastCut" ? "cut.lastCut" : "cut.cut");
  const when = (d: Day) => {
    const n = dueIn(today, d);
    return n === 0 ? t("ck.today") : n > 0 ? t("ck.in", { n }) : t("ck.late", { n: -n });
  };

  const row = (r: Row) => (
    <li key={r.id} className="flex items-center gap-3 py-2.5">
      <span className="ico ico-soft size-10 shrink-0 text-[1.125rem]" aria-hidden>
        {r.kind === "custom" ? "📌" : r.emoji}
      </span>
      <span className="min-w-0 flex-1">
        <bdi className={`block truncate text-[0.9375rem] font-semibold ${r.kind !== "linked" && r.done ? "text-ink-3 line-through" : "text-ink"}`}>{label(r)}</bdi>
        <span className={`block text-[0.75rem] font-medium ${r.kind !== "linked" && !r.done && dueIn(today, r.day) < 0 ? "text-warm" : "text-ink-3"}`}>
          {formatDay(r.day, { weekday: "short", day: "numeric", month: "short" })} · {r.kind === "linked" ? t(r.from === "fitting" ? "ck.fromSuit" : "ck.fromGroom") : when(r.day)}
        </span>
      </span>
      {r.kind === "custom" && (
        <button
          type="button"
          data-paper
          onClick={() => removeCustom(r.id, r.title)}
          aria-label={lang === "ar" ? `حذف ${r.title}` : `Delete ${r.title}`}
          className="press grid size-8 shrink-0 place-items-center rounded-full text-ink-3"
        >
          ×
        </button>
      )}
      {r.kind !== "linked" && (
        <button
          type="button"
          data-paper
          role="checkbox"
          aria-checked={r.done}
          aria-label={label(r)}
          onClick={() => toggle(r.id)}
          className={`press grid size-9 shrink-0 place-items-center rounded-full ${r.done ? "bg-accent text-accent-ink" : "border-2 border-line"}`}
        >
          {r.done && <Icon name="check" className="size-4" draw />}
        </button>
      )}
    </li>
  );

  return (
    <div>
      <div className="mb-1 flex items-baseline justify-between gap-3 text-[0.8125rem] font-semibold text-ink-2">
        <span>{t("ck.progress", { n: done, total })}</span>
        <span className="tabular" dir="ltr">{pct}%</span>
      </div>
      <progress className="st-work-prog w-full" value={done} max={Math.max(1, total)} />
      <ul className="mt-2 divide-y divide-line">{open.map(row)}</ul>
      {finished.length > 0 && (
        <>
          <button type="button" data-paper className="press mt-1 text-[0.8125rem] font-bold text-accent" onClick={() => setShowDone((v) => !v)} aria-expanded={showDone}>
            {t(showDone ? "ck.hideDone" : "ck.showDone", { n: finished.length })}
          </button>
          {showDone && <ul className="divide-y divide-line">{finished.map(row)}</ul>}
        </>
      )}
      <form
        className="mt-3 flex flex-wrap gap-2 rounded-2xl bg-sunken p-2"
        onSubmit={(e) => {
          e.preventDefault();
          const v = title.trim();
          if (!v || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return;
          vibrate("confirm");
          void save({ ...state, custom: [...state.custom, { id: `c-${Date.now().toString(36)}`, title: v.slice(0, 60), day }] });
          setTitle("");
        }}
      >
        <input
          dir="auto"
          value={title}
          maxLength={60}
          onChange={(e) => setTitle(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Escape" && title) {
              e.preventDefault();
              e.stopPropagation();
              setTitle("");
            }
          }}
          placeholder={t("ck.addPh")}
          aria-label={t("ck.addPh")}
          className="min-h-11 min-w-0 flex-[2_1_10rem] rounded-xl bg-card px-3 text-[0.9375rem] outline-none"
        />
        <input type="date" value={day} max={wedding} onChange={(e) => setDay(e.target.value as Day)} aria-label={t("ck.date")} className="min-h-11 flex-[1_1_8rem] rounded-xl bg-card px-2 text-[0.875rem] tabular" />
        <div className="st-tools-strip no-scrollbar flex-[1_1_100%]">
          {([7, 14, 30] as const).map((offset) => {
            const raw = addDays(today, offset);
            const target = raw <= wedding ? raw : wedding;
            return (
              <button
                key={offset}
                type="button"
                className="st-chip-btn"
                data-paper
                dir="ltr"
                aria-pressed={day === target}
                onClick={() => { vibrate("tick"); setDay(target); }}
              >
                {lang === "ar" ? `+${offset}ي` : `+${offset}d`}
              </button>
            );
          })}
        </div>
        <Button type="submit" variant="soft" className="flex-[1_1_100%]">
          {t("ck.add")}
        </Button>
      </form>
    </div>
  );
}
