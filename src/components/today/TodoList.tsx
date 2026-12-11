"use client";

import { useEffect, useRef, useState } from "react";
import { toast } from "@/lib/toast";
import { formatDay, type Day } from "@/lib/dates";
import type { Key } from "@/lib/i18n";
import { groupByPart, isLate, partNow, splitTodos, type DayPart, type TodoBase } from "@/lib/todo";
import { useI18n } from "@/lib/useI18n";
import { Icon } from "../Icon";
import { Card, CardTitle, TONE_FILL, TONE_TILE, type Tone as AreaTone } from "../ui";
import type { TodoKind } from "@/lib/todo";

/** Each kind of row wears its area's color. */
const KIND_TONE: Record<TodoKind, AreaTone> = {
  sleep: "sleep",
  weight: "body",
  habit: "accent",
  supp: "gold",
  workout: "move",
  water: "water",
  stand: "move",
  meals: "food",
  mood: "mood",
  note: "mind",
};

export type Tone = "accent" | "muted" | "warm" | "rose";
const TONE: Record<Tone, string> = { accent: "text-accent", muted: "text-ink-3", warm: "text-warm", rose: "text-rose" };

export interface TodoItem extends TodoBase {
  emoji: string;
  title: string;
  sub?: string | null;
  tone?: Tone;
  /** Tick it (or, for a count, add one). */
  onTap: () => void;
  /** A second tap, such as copying the last workout onto today. */
  side?: { label: string; onTap: () => void };
  /** Running counts (water, stands) get − and + instead of a single tick. */
  counter?: { onMinus: () => void; canMinus: boolean; minusLabel: string; plusLabel: string };
}

/** How long a fresh tick stays put (so you see it land) before it drops into Done. */
const LINGER_MS = 700;
const SHOW_DONE_KEY = "life-todo-show-done";

const PART_KEY: Record<DayPart, Key> = { morning: "todo.part.morning", day: "todo.part.day", evening: "todo.part.evening" };

export function TodoList({
  items,
  nowHHMM,
  hour,
  notToday,
  week,
  today,
}: {
  items: TodoItem[];
  nowHHMM: string;
  hour: number;
  notToday: string | null;
  /** This week's days with the share of their list done (null = still ahead). */
  week: { day: Day; score: number | null; gym?: boolean }[];
  today: Day;
}) {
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
  const groups = groupByPart(open);
  const now = partNow(hour);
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
      <div className="mb-3 h-2.5 overflow-hidden rounded-full bg-sunken" role="progressbar" aria-valuenow={finished} aria-valuemin={0} aria-valuemax={total} aria-label={t("todo.title")}>
        <div className="journey-fill h-full rounded-full" style={{ width: `${total ? (finished / total) * 100 : 0}%` }} />
      </div>

      {open.length === 0 ? (
        <p className="py-2 text-[15px] font-semibold text-accent">{t("todo.allDone")}</p>
      ) : (
        groups.map((g) => {
          const current = g.part === now;
          return (
          <section key={g.part} aria-label={t(PART_KEY[g.part])} className={current ? "now-panel" : undefined}>
            {groups.length > 1 && (
              <h3 className="mt-2.5 mb-1 flex items-center gap-1.5 px-2 text-[13px] font-bold text-ink-2">
                {t(PART_KEY[g.part])}
                {current && <span className="rounded-full bg-accent px-2 py-0.5 text-[10px] font-bold text-accent-ink normal-case">{t("todo.now")}</span>}
              </h3>
            )}
            <ul>
              {g.items.map((item, index) => (
                <Row
                  key={item.key}
                  item={item}
                  shownDone={(item as { shownDone?: boolean }).shownDone ?? item.done}
                  late={isLate(item, nowHHMM)}
                  featured={current && index === 0}
                  onTap={() => tap(item)}
                />
              ))}
            </ul>
          </section>
          );
        })
      )}

      {done.length > 0 && (
        <>
          <button
            type="button"
            onClick={toggleDone}
            aria-expanded={showDone}
            className="press mt-2 flex min-h-10 w-full items-center gap-1 px-1 text-[13px] font-bold text-ink-3"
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

      <WeekStrip week={week} today={today} />
    </Card>
  );
}

function Row({
  item,
  shownDone,
  late,
  featured,
  onTap,
}: {
  item: TodoItem;
  shownDone: boolean;
  late: boolean;
  featured?: boolean;
  onTap: () => void;
}) {
  // Animate only ticks that happen while you watch, not rows that load already done.
  const [loadedDone] = useState(shownDone);
  const pop = shownDone && !loadedDone;

  const box = (
    <span
      className={`mark grid shrink-0 place-items-center rounded-full border-2 ${featured ? "size-9" : "size-8"} ${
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
        className={`block leading-snug font-semibold transition-colors ${featured ? "text-[18px]" : "text-[16px]"} ${
          shownDone ? "text-ink-3 line-through decoration-2 decoration-accent/60" : ""
        }`}
      >
        <bdi>{item.title}</bdi>
      </span>
      {item.sub && <span className={`line-clamp-2 block text-sm ${shownDone ? "text-ink-3" : TONE[item.tone ?? "muted"]}`}>{item.sub}</span>}
    </span>
  );

  const emoji = (
    <span className={`grid shrink-0 place-items-center rounded-xl ${TONE_TILE[KIND_TONE[item.kind]]} ${featured ? "size-12 text-2xl" : "size-10 text-xl"} ${shownDone ? "opacity-60 saturate-50" : ""}`} aria-hidden>
      {item.emoji}
    </span>
  );

  if (item.counter) {
    const c = item.counter;
    return (
      <li className={`todo-row flex items-center gap-1 rounded-2xl px-2${shownDone ? " todo-row-done" : ""}${featured ? " row-next" : ""}${late ? " row-late" : ""}${pop ? " habit-sweep" : ""}`}>
        <button type="button" onClick={onTap} aria-label={c.plusLabel} className={`press flex min-w-0 flex-1 items-center gap-3 py-1 text-start ${featured ? "min-h-[4.75rem]" : "min-h-[4.25rem]"}`}>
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
          className={`press grid size-10 shrink-0 place-items-center rounded-xl on-fill ${TONE_FILL[KIND_TONE[item.kind]]}`}
        >
          <Icon name="plus" className="size-4" />
        </button>
      </li>
    );
  }

  return (
    <li className={`todo-row flex items-center gap-1 rounded-2xl px-2${shownDone ? " todo-row-done" : ""}${featured ? " row-next" : ""}${late ? " row-late" : ""}${pop ? " habit-sweep" : ""}`}>
      <button
        type="button"
        onClick={onTap}
        aria-pressed={shownDone}
        className={`press flex min-w-0 flex-1 items-center gap-3 py-1 text-start ${featured ? "min-h-[4.75rem]" : "min-h-[4.25rem]"}`}
      >
        {box}
        {emoji}
        {text}
        {item.time && (
          <span className={`tabular shrink-0 text-sm font-semibold ${shownDone ? "text-ink-3" : late ? "text-warm" : "text-ink-2"}`}>{item.time}</span>
        )}
      </button>
      {item.side && !shownDone && (
        <button type="button" onClick={item.side.onTap} className="press min-h-10 shrink-0 rounded-xl bg-accent px-3 text-sm font-semibold text-accent-ink">
          {item.side.label}
        </button>
      )}
    </li>
  );
}

const RING_R = 13;
const RING_C = 2 * Math.PI * RING_R;

/** This week at a glance: one ring per day, filled by how much of that day's list got done. */
function WeekStrip({ week, today }: { week: { day: Day; score: number | null; gym?: boolean }[]; today: Day }) {
  const { t } = useI18n();
  const past = week.filter((w) => w.score != null);
  if (!past.length) return null;
  const pct = Math.round((past.reduce((sum, w) => sum + (w.score ?? 0), 0) / past.length) * 100);
  return (
    <div className="mt-4 border-t border-line pt-3">
      <p className="mb-2 px-1 text-[13px] font-bold text-ink-2">{t("todo.week", { p: pct })}</p>
      <ol className="grid grid-cols-7 gap-1">
        {week.map((w) => {
          const isToday = w.day === today;
          const p = w.score == null ? null : Math.round(w.score * 100);
          return (
            <li
              key={w.day}
              className={`flex flex-col items-center gap-1 rounded-2xl py-1.5 ${isToday ? "bg-accent text-accent-ink shadow-[0_8px_16px_rgb(243_194_90/0.3)]" : ""} ${
                w.gym === false && !isToday ? "opacity-40" : ""
              }`}
              aria-label={p == null ? formatDay(w.day, { weekday: "long" }) : t("todo.dayPct", { day: formatDay(w.day, { weekday: "long" }), p })}
            >
              <svg viewBox="0 0 32 32" className={`size-8 -rotate-90 ${w.score == null ? "opacity-35" : ""}`} aria-hidden>
                <circle cx="16" cy="16" r={RING_R} fill="none" stroke={isToday ? "rgb(255 255 255 / 0.28)" : "var(--sunken)"} strokeWidth="4" />
                {w.score != null && w.score > 0 && (
                  <circle
                    cx="16"
                    cy="16"
                    r={RING_R}
                    fill="none"
                    stroke={isToday ? "#f4faf7" : "var(--accent)"}
                    strokeWidth="4"
                    strokeLinecap="round"
                    strokeDasharray={RING_C}
                    strokeDashoffset={RING_C * (1 - w.score)}
                    className="water-ring"
                  />
                )}
                {w.score === 1 && <circle cx="16" cy="16" r="6" fill={isToday ? "#f4faf7" : "var(--accent)"} />}
              </svg>
              <span className={`text-[11px] font-semibold ${isToday ? "text-accent-ink" : "text-ink-3"}`}>
                {formatDay(w.day, { weekday: "narrow" })}
              </span>
              <span className={`size-1.5 rounded-full ${w.gym === false ? "bg-transparent" : isToday ? "bg-white" : "bg-accent"}`} aria-hidden />
            </li>
          );
        })}
      </ol>
    </div>
  );
}
