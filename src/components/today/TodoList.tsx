"use client";

import { useEffect, useRef, useState } from "react";
import { toast } from "@/lib/toast";
import { isLate, splitTodos, type TodoBase } from "@/lib/todo";
import { useI18n } from "@/lib/useI18n";
import { Icon } from "../Icon";
import { Card, CardTitle } from "../ui";

export type Tone = "accent" | "muted" | "warm" | "rose";
const TONE: Record<Tone, string> = { accent: "text-accent", muted: "text-ink-3", warm: "text-warm", rose: "text-rose" };

export interface TodoItem extends TodoBase {
  emoji: string;
  title: string;
  sub?: string | null;
  tone?: Tone;
  /** Tick it (or, for a count, add one). */
  onTap: () => void;
  /** Running counts (water, stands) get − and + instead of a single tick. */
  counter?: { onMinus: () => void; canMinus: boolean; minusLabel: string; plusLabel: string };
}

/** How long a fresh tick stays put (so you see it land) before it drops into Done. */
const LINGER_MS = 700;
const SHOW_DONE_KEY = "life-todo-show-done";

export function TodoList({ items, nowHHMM, notToday }: { items: TodoItem[]; nowHHMM: string; notToday: string | null }) {
  const { t } = useI18n();
  const [lingering, setLingering] = useState<ReadonlySet<string>>(new Set());
  // Remembered across visits: some like to see what's done, some like it out of the way.
  const [showDone, setShowDone] = useState(() => {
    try {
      return localStorage.getItem(SHOW_DONE_KEY) !== "0";
    } catch {
      return true;
    }
  });
  const toggleDone = () => {
    setShowDone((v) => {
      try {
        localStorage.setItem(SHOW_DONE_KEY, v ? "0" : "1");
      } catch {}
      return !v;
    });
  };

  const tap = (item: TodoItem) => {
    if (!item.done) {
      setLingering((s) => new Set(s).add(item.key));
      window.setTimeout(
        () =>
          setLingering((s) => {
            const next = new Set(s);
            next.delete(item.key);
            return next;
          }),
        LINGER_MS,
      );
    }
    item.onTap();
  };

  const { open, done } = splitTodos(items.map((i) => (lingering.has(i.key) ? { ...i, done: false, shownDone: i.done } : i)));
  const total = items.length;
  const finished = items.filter((i) => i.done).length;
  const allDone = total > 0 && finished === total;

  // Cheer the moment the last row gets ticked (not when you open an already-finished day).
  const wasAllDone = useRef<boolean | null>(null);
  useEffect(() => {
    if (wasAllDone.current === false && allDone) toast("🎉", t("todo.cheer"), 3200);
    wasAllDone.current = allDone;
  }, [allDone, t]);

  return (
    <Card id="todo">
      <CardTitle
        right={
          <span className="tabular text-sm font-semibold text-ink-2">
            {finished}/{total}
          </span>
        }
      >
        {t("todo.title")}
      </CardTitle>
      <div className="mb-3 h-2 overflow-hidden rounded-full bg-sunken" aria-hidden>
        <div className="water-ring h-full rounded-full bg-accent" style={{ width: `${total ? (finished / total) * 100 : 0}%` }} />
      </div>

      {open.length === 0 ? (
        <p className="py-2 text-[15px] font-semibold text-accent">{t("todo.allDone")}</p>
      ) : (
        <ul className="-mx-2">
          {open.map((item) => (
            <Row
              key={item.key}
              item={item}
              shownDone={(item as { shownDone?: boolean }).shownDone ?? item.done}
              late={isLate(item, nowHHMM)}
              onTap={() => tap(item)}
            />
          ))}
        </ul>
      )}

      {done.length > 0 && (
        <>
          <button
            type="button"
            onClick={toggleDone}
            aria-expanded={showDone}
            className="press mt-2 flex min-h-10 w-full items-center gap-1 px-1 text-xs font-semibold tracking-wide text-ink-3 uppercase"
          >
            {t("todo.doneN", { n: done.length })}
            <Icon name={showDone ? "up" : "down"} className="size-4" />
          </button>
          {showDone && (
            <ul className="-mx-2">
              {done.map((item) => (
                <Row key={item.key} item={item} shownDone late={false} onTap={() => tap(item)} />
              ))}
            </ul>
          )}
        </>
      )}

      {notToday && <p className="mt-3 px-1 text-sm text-ink-3">{notToday}</p>}
    </Card>
  );
}

function Row({ item, shownDone, late, onTap }: { item: TodoItem; shownDone: boolean; late: boolean; onTap: () => void }) {
  // Animate only ticks that happen while you watch, not rows that load already done.
  const [loadedDone] = useState(shownDone);
  const pop = shownDone && !loadedDone;

  const box = (
    <span
      className={`mark grid size-7 shrink-0 place-items-center rounded-full border-2 ${
        shownDone ? "border-accent bg-accent text-accent-ink" : late ? "border-warm text-transparent" : "border-line text-transparent"
      }${pop ? " check-pop check-burst" : ""}`}
      aria-hidden
    >
      <Icon name="check" draw={shownDone} className="size-4" />
    </span>
  );

  const text = (
    <span className="min-w-0 flex-1">
      <span
        className={`block text-[16px] leading-snug font-semibold transition-colors ${
          shownDone ? "text-ink-3 line-through decoration-2 decoration-accent/60" : ""
        }`}
      >
        {item.title}
      </span>
      {item.sub && <span className={`line-clamp-2 block text-sm ${shownDone ? "text-ink-3" : TONE[item.tone ?? "muted"]}`}>{item.sub}</span>}
    </span>
  );

  const emoji = (
    <span className={`grid size-10 shrink-0 place-items-center rounded-xl bg-sunken text-xl ${shownDone ? "opacity-60" : ""}`} aria-hidden>
      {item.emoji}
    </span>
  );

  if (item.counter) {
    const c = item.counter;
    return (
      <li className={`flex items-center gap-1 rounded-2xl px-2${pop ? " habit-sweep" : ""}`}>
        <button type="button" onClick={onTap} aria-label={c.plusLabel} className="press flex min-h-16 min-w-0 flex-1 items-center gap-3 text-start">
          {box}
          {emoji}
          {text}
        </button>
        <button
          type="button"
          onClick={c.onMinus}
          disabled={!c.canMinus}
          aria-label={c.minusLabel}
          className="press grid size-10 shrink-0 place-items-center rounded-xl bg-sunken text-ink-2 disabled:opacity-30"
        >
          <Icon name="minus" className="size-4" />
        </button>
        <button
          type="button"
          onClick={onTap}
          aria-label={c.plusLabel}
          className="press grid size-10 shrink-0 place-items-center rounded-xl bg-accent text-accent-ink"
        >
          <Icon name="plus" className="size-4" />
        </button>
      </li>
    );
  }

  return (
    <li>
      <button
        type="button"
        onClick={onTap}
        aria-pressed={shownDone}
        className={`press flex min-h-16 w-full items-center gap-3 rounded-2xl px-2 text-start${pop ? " habit-sweep" : ""}`}
      >
        {box}
        {emoji}
        {text}
        {item.time && (
          <span className={`tabular shrink-0 text-sm font-semibold ${shownDone ? "text-ink-3" : late ? "text-warm" : "text-ink-2"}`}>{item.time}</span>
        )}
      </button>
    </li>
  );
}
