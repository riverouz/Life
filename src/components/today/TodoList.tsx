"use client";

import { useEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from "react";
import { toast } from "@/lib/toast";
import { formatDay, type Day } from "@/lib/dates";
import { vibrate } from "@/lib/haptics";
import { groupByPart, isLate, partNow, splitTodos, type TodoBase, type TodoKind } from "@/lib/todo";
import { useI18n } from "@/lib/useI18n";
import { Icon } from "../Icon";

/** Each kind of tile wears its area's colour. */
const KIND_HUE: Record<TodoKind, string> = {
  sleep: "var(--c-sleep)",
  weight: "var(--c-body)",
  habit: "var(--accent)",
  supp: "var(--gold)",
  workout: "var(--c-move)",
  water: "var(--c-water)",
  stand: "var(--c-move)",
  meals: "var(--c-food)",
  mood: "var(--c-mood)",
  note: "var(--c-mind)",
  task: "var(--c-wedding)",
};

export type Tone = "accent" | "muted" | "warm" | "rose";

export interface TodoItem extends TodoBase {
  emoji: string;
  title: string;
  sub?: string | null;
  tone?: Tone;
  /** Tick it (or, for a count, add one). Gets the tile so a spark can fly from it. */
  onTap: (from?: HTMLElement) => void;
  /** A second tap, such as copying the last workout onto today. */
  side?: { label: string; onTap: () => void };
  /** Running counts (water, stands): tap adds one, a sideways swipe takes one back. */
  counter?: { onMinus: () => void; canMinus: boolean; minusLabel: string; plusLabel: string; frac?: number };
}

/** How long a fresh tick stays put (so you see it land) before it moves to the shelf. */
const LINGER_MS = 650;
/** How long you hold a habit to finish it. */
const HOLD_MS = 420;
const HINT_KEY = "life-hold-hint";

/** Habits and supplements are held to finish; everything else is a tap. */
function holds(item: TodoItem) {
  return (item.kind === "habit" || item.kind === "supp") && !item.counter;
}

/**
 * Today as a deck of bold tiles. The next thing up is wide, the rest sit two by two,
 * and finished ones turn into gold coins on a shelf. Habits fill as you hold them.
 */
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

  const fire = (item: TodoItem, el?: HTMLElement) => {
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
    item.onTap(el);
  };

  const shown = items.map((i) => (lingering.has(i.key) ? { ...i, done: false, shownDone: i.done } : i));
  const { open, done } = splitTodos(shown);
  // The next thing to do: the first open one in the part of the day we're in, else the first open one.
  const now = partNow(hour);
  const ordered = groupByPart(open).flatMap((g) => g.items);
  const lead = ordered.find((i) => groupByPart([i])[0]?.part === now) ?? ordered[0];
  const rest = ordered.filter((i) => i !== lead);
  const total = items.length;
  const finished = items.filter((i) => i.done).length;
  const allDone = total > 0 && finished === total;

  // Cheer the moment the last one gets finished (not when you open an already-finished day).
  const wasAllDone = useRef<boolean | null>(null);
  useEffect(() => {
    if (wasAllDone.current === false && allDone) toast("🎉", t("todo.cheer"), 3200);
    wasAllDone.current = allDone;
  }, [allDone, t]);

  return (
    <section id="todo" aria-label={t("todo.title")} className="deck">
      <header className="mb-3 flex items-baseline justify-between px-1">
        <h2 className="text-[1.35rem] font-extrabold tracking-tight">{t("todo.title")}</h2>
        <span className="figure tabular text-[1.35rem] font-extrabold">
          <span className="text-accent">{finished}</span>
          <span className="text-ink-3">/{total}</span>
        </span>
      </header>

      {open.length === 0 ? (
        <p className="deck-done-line">{t("todo.allDone")}</p>
      ) : (
        <ul className="grid grid-cols-2 gap-2.5">
          {lead && <Tile key={lead.key} item={lead} wide late={isLate(lead, nowHHMM)} onFire={(el) => fire(lead, el)} />}
          {rest.map((item) => (
            <Tile key={item.key} item={item} late={isLate(item, nowHHMM)} onFire={(el) => fire(item, el)} />
          ))}
        </ul>
      )}

      {done.length > 0 && (
        <div className="mt-4">
          <p className="mb-2 px-1 text-[0.8125rem] font-bold text-ink-3">{t("todo.doneN", { n: done.length })}</p>
          <ul className="flex flex-wrap gap-2">
            {done.map((item) => (
              <Coin key={item.key} item={item} onFire={(el) => fire(item, el)} />
            ))}
          </ul>
        </div>
      )}

      {notToday && <p className="mt-3 px-1 text-sm text-ink-3">{notToday}</p>}

      <WeekStrip week={week} today={today} />
    </section>
  );
}

/**
 * Press handling shared by tiles and coins: hold to finish (with a fill you can feel),
 * tap for everything else, and a sideways swipe to take one back on a count.
 */
function usePress(item: TodoItem, onFire: (el: HTMLElement) => void) {
  const { t } = useI18n();
  const ref = useRef<HTMLButtonElement>(null);
  const [holding, setHolding] = useState(false);
  const [pop, setPop] = useState(0);
  const [nudge, setNudge] = useState(0);
  const timer = useRef<number | undefined>(undefined);
  const start = useRef<{ x: number; y: number; at: number } | null>(null);
  const fired = useRef(false);
  const lastDown = useRef(0);
  const hold = holds(item);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const finish = () => {
    const el = ref.current;
    setHolding(false);
    setPop((n) => n + 1);
    vibrate(item.done ? "tick" : "done");
    if (el) onFire(el);
  };

  const cancel = () => {
    window.clearTimeout(timer.current);
    setHolding(false);
  };

  const onPointerDown = (e: ReactPointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0) return;
    lastDown.current = Date.now();
    start.current = { x: e.clientX, y: e.clientY, at: Date.now() };
    fired.current = false;
    if (!hold) return;
    vibrate("tick");
    setHolding(true);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      fired.current = true;
      finish();
    }, HOLD_MS);
  };

  const onPointerMove = (e: ReactPointerEvent<HTMLButtonElement>) => {
    const s = start.current;
    if (!s) return;
    const dx = e.clientX - s.x;
    const dy = e.clientY - s.y;
    if (hold && Math.hypot(dx, dy) > 12) {
      cancel();
      start.current = null;
    }
    // A sideways swipe on a count pours one back out.
    if (item.counter && Math.abs(dx) > 44 && Math.abs(dx) > Math.abs(dy) * 1.5) {
      start.current = null;
      fired.current = true;
      if (item.counter.canMinus) {
        vibrate("tick");
        setNudge((n) => n + 1);
        item.counter.onMinus();
      }
    }
  };

  const onPointerUp = () => {
    const s = start.current;
    start.current = null;
    if (!hold) return;
    if (fired.current) return;
    cancel();
    fired.current = true;
    // A quick tap on a habit: a wobble, and (twice ever) a word on how it works.
    if (s && Date.now() - s.at < 300) {
      setNudge((n) => n + 1);
      try {
        const n = Number(localStorage.getItem(HINT_KEY) ?? "0");
        if (n < 2) {
          localStorage.setItem(HINT_KEY, String(n + 1));
          toast("✋", t("today.holdHint"));
        }
      } catch {}
    }
  };

  const onClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (hold) {
      // Keyboard, switch access and screen readers have no hold: their click finishes straight away.
      if (e.detail === 0 || Date.now() - lastDown.current > 1500) finish();
      return;
    }
    if (fired.current) {
      fired.current = false;
      return;
    }
    vibrate(item.counter ? "tap" : "tick");
    setPop((n) => n + 1);
    onFire(e.currentTarget);
  };

  return {
    ref,
    holding,
    pop,
    nudge,
    props: {
      ref,
      onPointerDown,
      onPointerMove,
      onPointerUp,
      onPointerCancel: () => {
        start.current = null;
        cancel();
      },
      onPointerLeave: () => {
        if (hold && !fired.current) cancel();
      },
      onClick,
      onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
    },
  };
}

function Tile({ item, wide = false, late, onFire }: { item: TodoItem; wide?: boolean; late: boolean; onFire: (el: HTMLElement) => void }) {
  const { t } = useI18n();
  const shownDone = (item as { shownDone?: boolean }).shownDone ?? item.done;
  const p = usePress(item, onFire);
  const hold = holds(item);
  const level = item.counter ? Math.min(1, Math.max(0, item.counter.frac ?? 0)) : 0;
  const style = { "--hue": KIND_HUE[item.kind], "--level": String(level) } as CSSProperties;
  const label = hold ? `${item.title}. ${t(shownDone ? "today.holdUndo" : "today.holdHint")}` : item.counter ? `${item.title}. ${item.counter.plusLabel}` : item.title;

  return (
    <li className={wide ? "col-span-2" : undefined}>
      <div className="relative">
        <button
          type="button"
          {...p.props}
          aria-label={label}
          aria-pressed={hold ? shownDone : undefined}
          className={`tile${wide ? " tile-wide" : ""}`}
          data-holding={p.holding ? "1" : "0"}
          data-done={shownDone ? "1" : "0"}
          data-late={late ? "1" : "0"}
          data-count={item.counter ? "1" : "0"}
          style={style}
        >
          {item.counter && <span className="tile-liquid" aria-hidden />}
          {hold && <span className="tile-fill" aria-hidden />}
          <span key={`p${p.pop}`} className={`tile-body${p.pop ? " tile-pop" : ""}`}>
            <span key={`n${p.nudge}`} className={`tile-top${p.nudge ? " tile-nudge" : ""}`}>
              <span className="tile-emoji" aria-hidden>
                {item.emoji}
              </span>
              {shownDone ? (
                <span className="tile-check" aria-hidden>
                  <Icon name="check" draw className="size-4" />
                </span>
              ) : item.time ? (
                <span className="tile-time tabular">{item.time}</span>
              ) : item.counter ? (
                <span className="tile-plus" aria-hidden>
                  <Icon name="plus" className="size-4" />
                </span>
              ) : null}
            </span>
            <span className="tile-title">
              <bdi>{item.title}</bdi>
            </span>
            {item.sub && <span className="tile-sub">{item.sub}</span>}
          </span>
        </button>
        {item.counter && (
          <button type="button" className="sr-only" onClick={item.counter.onMinus} disabled={!item.counter.canMinus}>
            {item.counter.minusLabel}
          </button>
        )}
        {item.side && !shownDone && (
          <button type="button" onClick={item.side.onTap} className="tile-side press">
            {item.side.label}
          </button>
        )}
      </div>
    </li>
  );
}

/** A finished item: a gold coin. Hold a habit's coin to undo it; tap the others to open them. */
function Coin({ item, onFire }: { item: TodoItem; onFire: (el: HTMLElement) => void }) {
  const { t } = useI18n();
  const p = usePress(item, onFire);
  const hold = holds(item);
  return (
    <li>
      <button
        type="button"
        {...p.props}
        className="coin"
        data-holding={p.holding ? "1" : "0"}
        aria-label={hold ? `${item.title}. ${t("today.holdUndo")}` : item.title}
        aria-pressed={hold ? true : undefined}
        title={item.title}
      >
        {hold && <span className="coin-drain" aria-hidden />}
        <span key={`n${p.nudge}`} className={p.nudge ? "tile-nudge" : undefined} aria-hidden>
          {item.emoji}
        </span>
      </button>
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
    <div className="mt-5">
      <p className="mb-2 px-1 text-[0.8125rem] font-bold text-ink-2">{t("todo.week", { p: pct })}</p>
      <ol className="grid grid-cols-7 gap-1">
        {week.map((w) => {
          const isToday = w.day === today;
          const p = w.score == null ? null : Math.round(w.score * 100);
          return (
            <li
              key={w.day}
              className={`flex flex-col items-center gap-1 rounded-2xl py-1.5 ${isToday ? "bg-accent text-accent-ink" : ""} ${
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
                  />
                )}
                {w.score === 1 && <circle cx="16" cy="16" r="6" fill={isToday ? "#f4faf7" : "var(--accent)"} />}
              </svg>
              <span className={`text-[0.6875rem] font-semibold ${isToday ? "text-accent-ink" : "text-ink-3"}`}>{formatDay(w.day, { weekday: "narrow" })}</span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
