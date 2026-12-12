"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { formatDay, type Day } from "@/lib/dates";
import { vibrate } from "@/lib/haptics";
import { hijriShort } from "@/lib/hijri";
import { shareCardText, shareCountdown } from "@/lib/shareCard";
import { toast } from "@/lib/toast";
import { useI18n } from "@/lib/useI18n";
import type { TodoKind } from "@/lib/todo";
import { Icon, type IconName } from "../../Icon";
import { Falcon } from "../../mascot/Falcon";
import { GearLink } from "../../ui";
import { SegRing } from "../../SegRing";
import { CountUp } from "../../cinema/CountUp";
import type { TodoItem } from "../TodoList";

/** Avatar, greeting, date and the two round buttons. */
export function TodayTop({ greeting, today, left, wedding, falconName }: { greeting: string; today: Day; left: number; wedding: Day; falconName?: string }) {
  const { t, lang } = useI18n();
  const hijri = hijriShort(today, lang);
  return (
    <header className="flex items-center gap-3 pt-2">
      <span className="tt-avatar" aria-hidden>
        <Falcon size={46} mood="happy" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[13px] font-medium text-ink-3">
          {formatDay(today, { weekday: "long", day: "numeric", month: "long" })}
          {hijri && <span> · {hijri}</span>}
        </p>
        <h1 className="truncate text-[22px] font-extrabold tracking-tight text-ink">{greeting}</h1>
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
              <span className="figure tabular text-[30px] leading-none font-extrabold text-ink">
                <CountUp value={pct} />
                <span className="text-[16px] text-ink-3">%</span>
              </span>
              <span className="mt-1 text-[11px] font-semibold text-ink-3">{t("clean.complete")}</span>
            </>
          )}
        </SegRing>
        <i className="pc-burst" aria-hidden />
      </span>
      <div className="min-w-0 flex-1 space-y-3">
        <div>
          <p className="text-[13px] font-semibold text-ink-3">{t("clean.today")}</p>
          <p className="text-[17px] font-bold text-ink">{total === 0 ? t("clean.allDone") : done === total ? t("clean.allDone") : t("clean.of", { n: done, total })}</p>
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
      <span className="text-[12px] text-ink-3">{label}</span>
      <span className="figure tabular ms-auto text-[15px] font-bold text-ink">{value}</span>
    </div>
  );
}

export interface QuickFacts {
  water: number;
  waterGoal: number;
  sleep: number | null;
  kg: number | null;
  goalKg: number | null;
  moodEmoji: string | null;
  moodLabel: string | null;
}

/** Four tap targets for the things logged most: water, sleep, weight and mood. */
export function QuickActions({
  facts,
  onWater,
  onSleep,
  onWeight,
  onMood,
}: {
  facts: QuickFacts;
  onWater: (from?: HTMLElement) => void;
  onSleep: () => void;
  onWeight: () => void;
  onMood: () => void;
}) {
  const { t } = useI18n();
  const toGoal = facts.kg != null && facts.goalKg != null ? facts.kg - facts.goalKg : null;
  return (
    <section aria-label={t("clean.quick")}>
      <h2 className="section-label">{t("clean.quick")}</h2>
      <div className="grid grid-cols-2 gap-3">
        <div className="card qa qa-water" style={{ "--hue": "var(--c-water)" } as CSSProperties}>
          <span className="qa-wave" aria-hidden style={{ "--v": String(facts.waterGoal ? Math.min(1, facts.water / facts.waterGoal) : 0) } as CSSProperties}>
            <svg viewBox="0 0 120 10" preserveAspectRatio="none">
              <path d="M0 5 Q 15 0 30 5 T 60 5 T 90 5 T 120 5 V 10 H 0 Z" />
            </svg>
          </span>
          <div className="relative flex items-start justify-between">
            <span className="ico size-10">
              <Icon name="drop" className="size-5" />
            </span>
            <button
              type="button"
              className="step press"
              aria-label={t("clean.water")}
              onClick={(e) => {
                vibrate("tick");
                onWater(e.currentTarget);
              }}
            >
              <Icon name="plus" className="size-5" />
            </button>
          </div>
          <div className="relative">
            <p className="text-[13px] font-semibold text-ink-3">{t("clean.water")}</p>
            <p className="figure tabular text-[24px] leading-tight font-extrabold text-ink">
              <span key={facts.water} className="count-pop inline-block">{facts.water}</span>
              <span className="text-[14px] font-bold text-ink-3"> / {facts.waterGoal}</span>
            </p>
            <div className="bar mt-2" style={{ "--bar": "var(--c-water)" } as CSSProperties}>
              <i style={{ "--v": String(facts.waterGoal ? Math.min(1, facts.water / facts.waterGoal) : 0) } as CSSProperties} />
            </div>
          </div>
        </div>
        <Tile
          hue="var(--c-sleep)"
          icon="moon"
          label={t("clean.sleep")}
          value={facts.sleep == null ? "—" : facts.sleep.toFixed(facts.sleep % 1 ? 1 : 0)}
          unit={facts.sleep == null ? t("clean.notYet") : t("clean.hours")}
          onTap={onSleep}
        />
        <Tile
          hue="var(--c-body)"
          icon="scale"
          label={t("clean.weight")}
          value={facts.kg == null ? "—" : facts.kg.toFixed(1)}
          unit={toGoal == null ? t("clean.notYet") : toGoal <= 0.05 ? t("clean.atGoal") : t("clean.toGoal", { n: toGoal.toFixed(1) })}
          onTap={onWeight}
        />
        <Tile
          hue="var(--c-mood)"
          icon="smile"
          label={t("clean.mood")}
          value={facts.moodEmoji ?? "—"}
          unit={facts.moodLabel ?? t("clean.howFeel")}
          onTap={onMood}
        />
      </div>
    </section>
  );
}

function Tile({ hue, icon, label, value, unit, onTap }: { hue: string; icon: IconName; label: string; value: string; unit: string; onTap: () => void }) {
  return (
    <button
      type="button"
      className="card qa press"
      style={{ "--hue": hue } as CSSProperties}
      onClick={() => {
        vibrate("tap");
        onTap();
      }}
    >
      <span className="ico size-10">
        <Icon name={icon} className="size-5" />
      </span>
      <span className="block">
        <span className="block text-[13px] font-semibold text-ink-3">{label}</span>
        <span className="figure tabular block text-[24px] leading-tight font-extrabold text-ink">{value}</span>
        <span className="block truncate text-[12px] text-ink-3">{unit}</span>
      </span>
    </button>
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
};
/** Habits take turns through a calm set of colours so a long list doesn't look like one block. */
const HABIT_HUES = ["var(--accent)", "var(--c-mind)", "var(--c-move)", "var(--c-sleep)", "var(--c-food)", "var(--c-body)"];

/** Open items first, finished ones after. Pure, so it can be tested. */
export function orderTasks<T extends { done: boolean }>(items: T[]): T[] {
  return [...items.filter((i) => !i.done), ...items.filter((i) => i.done)];
}

/** Today's list as clean rows: a coloured chip, a short title with grey sub-text, a tick. */
export function TaskList({ items }: { items: TodoItem[] }) {
  const { t } = useI18n();
  const done = items.filter((i) => i.done).length;
  // A fresh tick stays in place for a beat so you see it land, then drops to the finished group.
  const [hold, setHold] = useState<ReadonlySet<string>>(new Set());
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach((x) => window.clearTimeout(x)), []);
  const shown = items.map((i) => (hold.has(i.key) ? { ...i, done: false, flash: true } : { ...i, flash: false }));
  const ordered = orderTasks(shown);

  const wasAll = useRef<boolean | null>(null);
  const allDone = items.length > 0 && done === items.length;
  useEffect(() => {
    if (wasAll.current === false && allDone) toast("🎉", t("todo.cheer"), 3200);
    wasAll.current = allDone;
  }, [allDone, t]);

  let habitN = 0;
  return (
    <section id="todo" className="card px-4 pt-3 pb-1" aria-label={t("clean.list")}>
      <header className="flex items-baseline justify-between pb-1">
        <h2 className="text-[17px] font-bold text-ink">{t("clean.list")}</h2>
        <span className="text-[13px] font-semibold text-ink-3 tabular">{t("clean.of", { n: done, total: items.length })}</span>
      </header>
      {ordered.map((item) => {
        const hue = item.kind === "habit" ? HABIT_HUES[habitN++ % HABIT_HUES.length] : KIND_HUE[item.kind];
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
        return (
          <div key={item.key} className={`task ${isDone && !item.counter ? "task-done" : ""} ${item.flash ? "task-flash" : ""}`} style={{ "--hue": hue } as CSSProperties}>
            <span className="ico ico-soft size-10 text-[18px]" aria-hidden>
              {item.kind === "habit" || item.kind === "supp" ? <span>{item.emoji}</span> : <Icon name={KIND_ICON[item.kind]} className="size-5" />}
            </span>
            <button type="button" className="min-w-0 flex-1 text-start" onClick={(e) => tap(e.currentTarget)}>
              <span className="task-title block truncate text-[15px] font-semibold text-ink">{item.title}</span>
              {item.sub && <span className="block truncate text-[12px] text-ink-3">{item.sub}</span>}
              {item.counter?.frac != null && (
                <span className="bar mt-1.5 block max-w-40" style={{ "--bar": hue } as CSSProperties}>
                  <i style={{ "--v": String(Math.min(1, Math.max(0, item.counter.frac))) } as CSSProperties} />
                </span>
              )}
            </button>
            {item.side && !item.done && (
              <button type="button" className="press rounded-full bg-sunken px-3 py-1.5 text-[12px] font-semibold text-ink-2" onClick={item.side.onTap}>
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
                <Icon name="check" className="size-4" />
              </button>
            )}
          </div>
        );
      })}
      {items.length === 0 && <p className="py-4 text-[14px] text-ink-3">{t("clean.allDone")}</p>}
    </section>
  );
}
