"use client";

import { useDraft } from "@/lib/drafts";
import { useState, type CSSProperties } from "react";
import { addHabit, updateHabit } from "@/lib/actions";
import { sortDump, TASK_KIND, type Sorted } from "@/lib/brainDump";
import { addDays, formatDay, type Day } from "@/lib/dates";
import { putEntry, removeEntry } from "@/lib/entries";
import { useI18n } from "@/lib/useI18n";
import { vibrate } from "../ui";
import { Icon } from "../Icon";
import type { TodoItem } from "./TodoList";

type Made = { sorted: Sorted; undo: () => Promise<void>; undone: boolean };

/**
 * "Clear your head": type whatever is on your mind, one thing a line, and Sort it turns
 * each line into a habit (repeating days), a reminder (a one-off with a time) or a to-do.
 * All on the phone, no outside service. What it made shows below, each with its own Undo.
 */
export function ClearYourHead({ today, open = [] }: { today: Day; open?: TodoItem[] }) {
  const { t } = useI18n();
  const [text, setText] = useDraft("head");
  const [made, setMade] = useState<Made[] | null>(null);
  const [empty, setEmpty] = useState(false);
  const [busy, setBusy] = useState(false);

  const sort = async () => {
    const items = sortDump(text, today);
    if (!items.length) {
      setEmpty(true);
      return;
    }
    setBusy(true);
    const out: Made[] = [];
    for (const s of items) {
      if (s.kind === "habit") {
        const h = await addHabit(
          { name: s.name, emoji: s.emoji, kind: "habit", remindAt: s.time, frequency: s.days === "0123456" ? "daily" : "days", days: s.days },
          today,
        );
        out.push({ sorted: s, undone: false, undo: () => updateHabit(h.id, { archived: true }) });
      } else {
        const e = await putEntry({ kind: TASK_KIND, day: s.day, data: { title: s.title, emoji: s.emoji, time: s.time, done: false } });
        out.push({ sorted: s, undone: false, undo: () => removeEntry(e.id) });
      }
    }
    vibrate("done");
    setMade(out);
    setText("");
    setBusy(false);
  };

  const dayWord = (d: Day) =>
    d === today ? t("dump.today") : d === addDays(today, 1) ? t("dump.tomorrow") : formatDay(d, { weekday: "long" });
  const daysWord = (days: string) => {
    if (days === "0123456") return t("dump.everyDay");
    // A Sunday to name each weekday by: 2026-12-20 is a Sunday.
    return days
      .split("")
      .map((n) => formatDay(addDays("2026-12-20", Number(n)), { weekday: "short" }))
      .join(" · ");
  };
  const label = (s: Sorted) =>
    s.kind === "habit"
      ? [t("dump.habit"), daysWord(s.days), s.time].filter(Boolean).join(" · ")
      : [s.time ? t("dump.reminder") : t("dump.task"), dayWord(s.day), s.time].filter(Boolean).join(" · ");

  return (
    <section className="card tg-card dump" aria-labelledby="dump-title">
      <div className="tg-head" style={{ "--hue": "var(--accent)" } as CSSProperties}>
        <span className="tg-ico" aria-hidden>
          <Icon name="brain" className="size-3.5" />
        </span>
        <h2 id="dump-title" className="tg-label">{t("dump.title")}</h2>
        <span className="tg-right">{t("dump.short")}</span>
      </div>
      {made ? (
        <>
          <p className="mt-1 text-[0.8125rem] text-ink-3">{t("dump.made")}</p>
          <ul className="mt-2 space-y-1.5">
            {made.map((m, i) => (
              <li key={i} className={`dump-row${m.undone ? " is-undone" : ""}`}>
                <span className="text-xl" aria-hidden>{m.sorted.emoji}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold text-ink">{m.sorted.kind === "habit" ? m.sorted.name : m.sorted.title}</span>
                  <span className="block truncate text-[0.8125rem] text-ink-3">{m.undone ? t("dump.undone") : label(m.sorted)}</span>
                </span>
                {!m.undone && (
                  <button
                    type="button"
                    className="press dump-undo"
                    onClick={async () => {
                      await m.undo();
                      setMade((all) => all && all.map((x, j) => (j === i ? { ...x, undone: true } : x)));
                    }}
                  >
                    {t("dump.undo")}
                  </button>
                )}
              </li>
            ))}
          </ul>
          <button type="button" className="press dump-go mt-3" onClick={() => setMade(null)}>
            {t("dump.done")}
          </button>
        </>
      ) : (
        <>
          {open.length > 0 && (
            <ul className="mt-2 space-y-1.5">
              {open.map((x) => (
                <li key={x.key}>
                  <button
                    type="button"
                    className="press dump-row dump-todo w-full"
                    data-done={x.done ? "1" : undefined}
                    aria-pressed={x.done}
                    onClick={(e) => x.onTap(e.currentTarget)}
                  >
                    <span className="tg-check" aria-hidden>{x.done && <Icon name="check" className="size-4" />}</span>
                    <span className="text-lg" aria-hidden>{x.emoji}</span>
                    <span className="min-w-0 flex-1 text-start">
                      <bdi className="block truncate font-semibold text-ink">{x.title}</bdi>
                      {(x.time || x.sub) && <span className="block truncate text-[0.75rem] text-ink-3">{[x.time, x.sub].filter(Boolean).join(" · ")}</span>}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          <textarea
            className="dump-box mt-2"
            rows={open.length ? 2 : 3}
            value={text}
            dir="auto"
            placeholder={t("dump.placeholder")}
            aria-label={t("dump.hint")}
            onChange={(e) => {
              setText(e.target.value);
              setEmpty(false);
            }}
          />
          <div className="mt-2 flex items-center gap-3">
            <p className="min-w-0 flex-1 text-[0.75rem] text-ink-3">{empty ? t("dump.nothing") : t("dump.hint")}</p>
            <button type="button" className="press dump-go dump-go-s" disabled={busy || !text.trim()} onClick={sort}>
              {t("dump.sort")}
            </button>
          </div>
        </>
      )}
    </section>
  );
}

