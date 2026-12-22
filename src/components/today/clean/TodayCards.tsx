"use client";

import type { BodyClock } from "@/lib/care";
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { formatDay, type Day } from "@/lib/dates";
import { vibrate } from "@/lib/haptics";
import { hijriShort } from "@/lib/hijri";
import { shareCardText, shareCountdown } from "@/lib/shareCard";
import { toast } from "@/lib/toast";
import { useI18n } from "@/lib/useI18n";
import type { TodoKind } from "@/lib/todo";
import { dayMinute, planDay, timeOf, type DayClock, type Period } from "@/lib/timeline";
import { shiftTime } from "@/lib/prefs";
import { nowMinIn } from "@/lib/care";
import type { Key } from "@/lib/i18n";
import { Icon, type IconName } from "../../Icon";
import { Falcon } from "../../mascot/Falcon";
import { GearLink } from "../../ui";
import { SegRing } from "../../SegRing";
import { CountUp } from "../../cinema/CountUp";
import type { TodoItem } from "../TodoList";

/** Avatar, greeting, date and the two round buttons. */
export function TodayTop({ greeting, today, left, wedding, falconName, line }: { greeting: string; today: Day; left: number; wedding: Day; falconName?: string; line?: string }) {
  const { t, lang } = useI18n();
  const hijri = hijriShort(today, lang);
  return (
    <header className="tt-head flex items-center gap-3 pt-2">
      <span className="tt-avatar" aria-hidden>
        <Falcon size={46} mood="happy" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[0.8125rem] font-medium leading-snug text-ink-3">
          {formatDay(today, { weekday: "long", day: "numeric", month: "long" })}
          {hijri && <span> · {hijri}</span>}
        </p>
        <h1 className="truncate text-[1.375rem] font-extrabold tracking-tight text-ink">{greeting}</h1>
        {line && <p className="tt-needs">{line}</p>}
      </div>
      {left > 0 && (
        <button
          type="button"
          className="icon-btn press"
          aria-label={t("share.btn")}
          onClick={async () => {
            vibrate("tap");
            const date = formatDay(wedding, { day: "numeric", month: "long", year: "numeric" });
            const r = await shareCountdown(shareCardText(left, date, lang, falconName ?? ""));
            if (r === "saved") toast("🖼️", t("share.saved"));
            else if (r === "failed") toast("⚠️", t("share.failed"));
          }}
        >
          <Icon name="share" className="size-5" />
        </button>
      )}
      <GearLink />
    </header>
  );
}

/** Today's list as one segmented ring, with what's done and what's left beside it. */
export function ProgressCard({ done, total }: { done: number; total: number }) {
  const { t } = useI18n();
  const pct = total ? Math.round((done / total) * 100) : 0;
  const complete = total > 0 && done >= total;
  // The moment the last row is ticked the ring turns green and pops once; on a later load it just shows done.
  const was = useRef<boolean | null>(null);
  const [justDone, setJustDone] = useState(false);
  useEffect(() => {
    if (was.current === false && complete) {
      setJustDone(true);
      const id = window.setTimeout(() => setJustDone(false), 1400);
      was.current = complete;
      return () => window.clearTimeout(id);
    }
    was.current = complete;
  }, [complete]);
  return (
    <section className="card pc flex items-center gap-5 p-5" data-done={complete ? "1" : undefined} data-pop={justDone ? "1" : undefined} aria-label={t("clean.today")}>
      <span className="pc-ring relative">
        <SegRing value={total ? done / total : 0} size={128} thickness={12} segments={24} hue={complete ? "var(--c-food)" : undefined} label={t("clean.of", { n: done, total })}>
          {complete ? (
            <span className="pc-check grid size-14 place-items-center rounded-full text-white" aria-hidden>
              <svg viewBox="0 0 24 24" className="size-8" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                <path className="pc-tick" d="M5 12.5l4.5 4.5L19 7.5" />
              </svg>
            </span>
          ) : (
            <>
              <span className="figure tabular text-[1.875rem] leading-none font-extrabold text-ink">
                <CountUp value={pct} />
                <span className="text-[1rem] text-ink-3">%</span>
              </span>
              <span className="mt-1 text-[0.6875rem] font-semibold text-ink-3">{t("clean.complete")}</span>
            </>
          )}
        </SegRing>
        <i className="pc-burst" aria-hidden />
      </span>
      <div className="min-w-0 flex-1 space-y-3">
        <div>
          <p className="text-[0.8125rem] font-semibold text-ink-3">{t("clean.today")}</p>
          <p className="text-[1.0625rem] font-bold text-ink">{total === 0 ? t("clean.allDone") : done === total ? t("clean.allDone") : t("clean.of", { n: done, total })}</p>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Legend hue={complete ? "var(--c-food)" : "var(--accent)"} label={t("clean.done")} value={done} />
          <Legend hue="var(--ring-off)" label={t("clean.left")} value={Math.max(0, total - done)} />
        </div>
      </div>
    </section>
  );
}

function Legend({ hue, label, value }: { hue: string; label: string; value: number }) {
  return (
    <div className="flex items-center gap-2">
      <i className="size-2.5 shrink-0 rounded-full" style={{ background: hue }} />
      <span className="text-[0.75rem] text-ink-3">{label}</span>
      <span className="figure tabular ms-auto text-[0.9375rem] font-bold text-ink">{value}</span>
    </div>
  );
}

const KIND_ICON: Record<TodoKind, IconName> = {
  sleep: "moon",
  weight: "scale",
  habit: "check",
  supp: "pill",
  workout: "dumbbell",
  water: "drop",
  stand: "stand",
  meals: "fork",
  mood: "smile",
  note: "pen",
  task: "check",
};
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
const SUPP_GROUP = "__supps";

/** Habits take turns through a calm set of colours so a long list doesn't look like one block. */
const HABIT_HUES = ["var(--accent)", "var(--c-mind)", "var(--c-move)", "var(--c-sleep)", "var(--c-food)", "var(--c-body)"];

/** Open items first, finished ones after. Pure, so it can be tested. */
export function orderTasks<T extends { done: boolean }>(items: T[]): T[] {
  return [...items.filter((i) => !i.done), ...items.filter((i) => i.done)];
}

/**
 * Today as your real day: open rows sit at their clock times under Morning, Afternoon,
 * Evening and Night, with a "now" line, the next thing lit up and earlier rows faded.
 * Water and stands, done a little at a time, sit on top; finished rows fold into "Done".
 */
export interface TimelineNote {
  id: string;
  emoji: string;
  text: string;
  tone: "gold" | "calm";
  onClick?: () => void;
}

export function TaskList({
  items,
  clock,
  tz,
  at,
  showCount = false,
  bodyClock = null,
  notes = [],
}: {
  items: TodoItem[];
  clock: DayClock;
  tz: string;
  /** Fixed "HH:MM" for tests. */
  at?: string;
  showCount?: boolean;
  /** The wedding-week body clock, shown as one line under the heading that week. */
  bodyClock?: BodyClock | null;
  /** Wedding notes that belong to today only, like a haircut day or a calm check. */
  notes?: TimelineNote[];
}) {
  const { t } = useI18n();
  const done = items.filter((i) => i.done).length;
  // A fresh tick stays in place for a beat so you see it land, then folds away.
  const [hold, setHold] = useState<ReadonlySet<string>>(new Set());
  const [openDone, setOpenDone] = useState(false);
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach((x) => window.clearTimeout(x)), []);
  // The now line moves with the clock.
  const [ticked, setTicked] = useState<string | null>(null);
  useEffect(() => {
    if (at) return;
    const id = window.setInterval(() => setTicked(clockNow(tz)), 30_000);
    return () => window.clearInterval(id);
  }, [tz, at]);
  const now = at ?? ticked ?? clockNow(tz);
  const shown = items.map((i) => (hold.has(i.key) ? { ...i, done: false, flash: true } : { ...i, flash: false }));
  // Two or more supplements sit together in one row, each a small chip you tap.
  const supps = shown.filter((i) => i.kind === "supp");
  const grouped = supps.length >= 2;
  const suppsDone = supps.every((i) => i.done);
  const group = (list: (TodoItem & { flash: boolean })[]) => {
    if (!grouped) return list;
    const inList = list.filter((i) => i.kind === "supp");
    if (!inList.length) return list.filter((i) => i.kind !== "supp");
    // The shared row sits at the earliest supplement still to take.
    const times = inList.map((i) => timeOf(i, clock)).filter((x): x is string => !!x);
    const first = times.sort((a, b) => dayMinute(a, clock.wake) - dayMinute(b, clock.wake))[0];
    const out: (TodoItem & { flash: boolean })[] = [];
    let placed = false;
    for (const i of list) {
      if (i.kind !== "supp") out.push(i);
      else if (!placed) {
        out.push({ ...i, key: SUPP_GROUP, done: suppsDone, flash: false, time: first ?? i.time, part: first ? undefined : i.part });
        placed = true;
      }
    }
    return out;
  };
  const plan = planDay(group(shown.filter((i) => !i.done)), clock, now);
  const finished = suppsDone ? group(shown.filter((i) => i.done)) : group(shown.filter((i) => i.done)).filter((i) => i.key !== SUPP_GROUP);

  const wasAll = useRef<boolean | null>(null);
  const allDone = items.length > 0 && done === items.length;
  useEffect(() => {
    if (wasAll.current === false && allDone) toast("🎉", t("todo.cheer"), 3200);
    wasAll.current = allDone;
  }, [allDone, t]);

  // Each habit keeps its colour wherever it sits in the list.
  const habitHue = new Map(items.filter((i) => i.kind === "habit").map((i, n) => [i.key, HABIT_HUES[n % HABIT_HUES.length]]));

  const row = (item: TodoItem & { flash: boolean }, time: string | null, cls = "") => {
    const hue = item.kind === "habit" ? (habitHue.get(item.key) ?? HABIT_HUES[0]) : KIND_HUE[item.kind];
    const isDone = item.done || item.flash;
    const tap = (el: HTMLElement) => {
      vibrate(item.done ? "tap" : "tick");
      if (!item.done && !item.counter && (item.kind === "habit" || item.kind === "supp")) {
        setHold((s) => new Set(s).add(item.key));
        timers.current.push(
          window.setTimeout(
            () =>
              setHold((s) => {
                const next = new Set(s);
                next.delete(item.key);
                return next;
              }),
            700,
          ),
        );
      }
      item.onTap(el);
    };
    const n = supps.filter((x) => x.done).length;
    return (
      <div key={item.key} id={`tl-${item.key}`} className={`tl-row ${cls}`} style={{ "--hue": hue } as CSSProperties}>
        <span className="tl-time tabular" aria-hidden={!time}>
          {time && <time dateTime={time}>{time}</time>}
        </span>
        {item.key === SUPP_GROUP ? (
          <div className={`task task-supps ${suppsDone ? "task-done" : ""}`}>
            <span className="ico ico-soft size-10 text-[1.125rem]" aria-hidden>
              <Icon name="pill" className="size-5" />
            </span>
            <div className="min-w-0 flex-1">
              <span className="task-title block truncate text-[0.9375rem] font-semibold text-ink">
                {t("supp.title")} <span className="text-[0.75rem] font-medium text-ink-3 tabular">{t("supp.of", { n, total: supps.length })}</span>
              </span>
              <span className="mt-1.5 flex flex-wrap gap-1.5">
                {supps.map((x) => (
                  <button
                    key={x.key}
                    type="button"
                    className="supp-chip press"
                    data-on={x.done ? "1" : "0"}
                    role="checkbox"
                    aria-checked={x.done}
                    onClick={(e) => {
                      vibrate(x.done ? "tap" : "tick");
                      x.onTap(e.currentTarget);
                    }}
                  >
                    {x.done ? <Icon name="check" className="size-3.5" draw /> : <span aria-hidden>{x.emoji}</span>}
                    <bdi>{x.title}</bdi>
                  </button>
                ))}
              </span>
            </div>
          </div>
        ) : (
          <div className={`task ${isDone && !item.counter ? "task-done" : ""} ${item.flash ? "task-flash" : ""}`}>
            <span className="ico ico-soft size-10 text-[1.125rem]" aria-hidden>
              {item.kind === "habit" || item.kind === "supp" || item.kind === "task" ? <span>{item.emoji}</span> : <Icon name={KIND_ICON[item.kind]} className="size-5" />}
            </span>
            <button type="button" className="min-w-0 flex-1 text-start" onClick={(e) => tap(e.currentTarget)}>
              <span className="task-title block truncate text-[0.9375rem] font-semibold text-ink">{item.title}</span>
              {item.sub && <span className="block truncate text-[0.75rem] text-ink-3">{item.sub}</span>}
              {item.counter?.frac != null && (
                <span className="bar mt-1.5 block max-w-40" style={{ "--bar": hue } as CSSProperties}>
                  <i style={{ "--v": String(Math.min(1, Math.max(0, item.counter.frac))) } as CSSProperties} />
                </span>
              )}
            </button>
            {item.side && !item.done && (
              <button type="button" className="press rounded-full bg-sunken px-3 py-1.5 text-[0.75rem] font-semibold text-ink-2" onClick={item.side.onTap}>
                {item.side.label}
              </button>
            )}
            {item.counter ? (
              <span className="flex items-center gap-1.5">
                {item.counter.canMinus && (
                  <button type="button" className="step press" style={{ background: "var(--sunken)", color: "var(--ink-2)" }} aria-label={item.counter.minusLabel} onClick={item.counter.onMinus}>
                    <Icon name="minus" className="size-4" />
                  </button>
                )}
                <button type="button" className="step press" aria-label={item.counter.plusLabel} onClick={(e) => tap(e.currentTarget)}>
                  <Icon name="plus" className="size-5" />
                </button>
              </span>
            ) : (
              <button
                type="button"
                className="tick press"
                data-on={isDone ? "1" : "0"}
                role="checkbox"
                aria-checked={isDone}
                aria-label={item.title}
                onClick={(e) => tap(e.currentTarget)}
              >
                {/* Re-mounts when ticked, so the check draws itself in. */}
                <Icon key={isDone ? "on" : "off"} name="check" className="size-4" draw={isDone} />
              </button>
            )}
          </div>
        )}
      </div>
    );
  };

  const nowLine = (
    <div key="__now" className="tl-now" role="note">
      <span className="tl-time tabular">{now}</span>
      <span className="tl-now-dot" aria-hidden />
      <span className="tl-now-label">{t("dayline.now")}</span>
      <span className="tl-now-rule" aria-hidden />
    </div>
  );
  const body: ReactNode[] = [];
  let period: Period | null = null;
  plan.rows.forEach((r, i) => {
    if (i === plan.nowAt) body.push(nowLine);
    if (r.period !== period) {
      period = r.period;
      body.push(<PeriodHead key={`p-${r.period}`} period={r.period} />);
    }
    body.push(row(r.item, r.time, `${r.past ? "tl-past" : ""} ${r.item.key === plan.nextKey ? "tl-next" : ""}`));
  });
  if (plan.nowAt >= plan.rows.length && plan.rows.length) body.push(nowLine);

  return (
    <section id="todo" className="card tl px-4 pt-3 pb-1" aria-label={t("dayline.title")}>
      <header className="flex items-baseline justify-between pb-1">
        <h2 className="text-[1.0625rem] font-bold text-ink">{t("dayline.title")}</h2>
        {showCount && items.length > 0 && <span className="text-[0.8125rem] font-semibold text-ink-3 tabular">{t("clean.of", { n: done, total: items.length })}</span>}
      </header>
      {bodyClock && bodyClock.day <= 7 && (
        <p className="tl-clock">
          <span aria-hidden>⏰</span> {t(bodyClock.steady ? "clock.todaySteady" : "clock.today", { day: bodyClock.day, wake: bodyClock.wake, bed: bodyClock.bed })}
        </p>
      )}
      {notes.map((n) =>
        n.onClick ? (
          <button key={n.id} type="button" onClick={n.onClick} className="tl-clock tl-note press" data-tone={n.tone}>
            <span aria-hidden>{n.emoji}</span> <span className="min-w-0 flex-1">{n.text}</span>
            <span aria-hidden className="flip-rtl inline-block">→</span>
          </button>
        ) : (
          <p key={n.id} className="tl-clock tl-note" data-tone={n.tone}>
            <span aria-hidden>{n.emoji}</span> {n.text}
          </p>
        ),
      )}
      {plan.allDay.length > 0 && (
        <>
          <PeriodHead period="allDay" />
          {plan.allDay.map((i) => row(i, null, "tl-allday"))}
        </>
      )}
      {plan.rows.length === 0 && plan.allDay.length === 0 && <p className="py-4 text-[0.875rem] font-semibold text-ink-2">{t("clean.allDone")}</p>}
      {body}
      {openDone && finished.map((i, n) => row(i, timeOf(i, clock), n === 0 ? "tl-first-done" : ""))}
      {finished.length > 0 && (
        <button
          type="button"
          className="task-fold press"
          aria-expanded={openDone}
          onClick={() => {
            vibrate("tap");
            setOpenDone((v) => !v);
          }}
        >
          <span className="task-fold-n figure tabular" key={finished.length}>{finished.length}</span>
          <span className="flex-1 text-start">{t(openDone ? "clean.hideDone" : "clean.showDone")}</span>
          <Icon name="down" className="task-fold-chev size-4" />
        </button>
      )}
    </section>
  );
}

const PERIOD_ICON: Record<Period | "allDay", IconName> = { allDay: "drop", morning: "sunrise", afternoon: "sun", evening: "sunset", night: "moon" };

function PeriodHead({ period }: { period: Period | "allDay" }) {
  const { t } = useI18n();
  return (
    <h3 className="tl-head" data-period={period}>
      <Icon name={PERIOD_ICON[period]} className="size-3.5" />
      {t(`dayline.${period}` as Key)}
    </h3>
  );
}

export function clockNow(tz: string): string {
  return shiftTime("00:00", nowMinIn(tz));
}
