"use client";

import { useState, type CSSProperties, type ReactNode } from "react";
import { addDays, formatDay, type Day } from "@/lib/dates";
import { vibrate } from "@/lib/haptics";
import { countWords, type Key } from "@/lib/i18n";
import { heroCount } from "./clean/WeddingHero";
import { useI18n } from "@/lib/useI18n";
import type { Readiness } from "@/lib/working";
import { Icon, type IconName } from "../Icon";
import { ClearYourHead } from "./ClearYourHead";
import type { TodoItem } from "./TodoList";

export interface GridNext {
  item: TodoItem;
  time: string;
  late: boolean;
}

/**
 * Today as a grid of cards you take in at once, the way the reels do it: one big figure
 * or picture per card, logging right on the card. Ring and countdown side by side,
 * water and sleep side by side, then habits, your head, and the rest of the day as tiles.
 */
export function TodayGrid(p: {
  today: Day;
  done: number;
  total: number;
  left: number;
  wedding: Day;
  perWeek: number;
  ready: Readiness | null;
  week: { day: Day; level: number | null }[];
  weight: { kg: number; toGoal: number | null; frac: number | null } | null;
  onWeigh: () => void;
  next: GridNext | null;
  evening: { n: number; onOpen: () => void } | null;
  water: TodoItem | null;
  waterN: number;
  waterGoal: number;
  sleep: number | null;
  sleepWeek: (number | null)[];
  onSleep: () => void;
  habits: { item: TodoItem; history: boolean[] }[];
  tasks: TodoItem[];
  rest: TodoItem[];
  onTimeline: () => void;
  winding: boolean;
}) {
  const { t, lang } = useI18n();
  const pct = p.total ? Math.round((p.done / p.total) * 100) : 0;
  const openHabits = p.habits.filter((h) => !h.item.done).length;

  return (
    <div className="tg">
      {/* This week, today lit. */}
      <section className="card tg-card tg-wide tg-weekcard" aria-label={formatDay(p.today, { month: "long", year: "numeric" })}>
        <p className="tg-month">{formatDay(p.today, { month: "long", year: "numeric" })}</p>
        <ol className="tg-week">
          {p.week.map((w) => (
            <li key={w.day} data-today={w.day === p.today ? "1" : undefined} data-future={w.day > p.today ? "1" : undefined}>
              <span className="tg-wd">{formatDay(w.day, { weekday: "short" })}</span>
              <b className="tabular">{Number(w.day.slice(8))}</b>
              <i data-l={w.level == null ? undefined : w.level >= 0.99 ? "3" : w.level >= 0.5 ? "2" : w.level > 0 ? "1" : "0"} />
            </li>
          ))}
        </ol>
      </section>

      {/* The countdown, as the one dark hero. */}
      <section className="card tg-card tg-wide tg-hero" aria-label={t("tg.wedding")}>
        <div className="tg-hero-top">
          <span className="tg-label tg-hero-label">{t("tg.wedding")}</span>
          {p.ready && p.left > 0 && (
            <span className="tg-hero-ready">
              {t("tg.ready")} <b className="tabular">{p.ready.score}</b>
              {p.ready.change ? <span> {p.ready.change > 0 ? "↑" : "↓"}{Math.abs(p.ready.change)}</span> : null}
            </span>
          )}
        </div>
        <Countdown left={p.left} today={p.today} wedding={p.wedding} perWeek={p.perWeek} />
      </section>

      {/* The day, as one ring. */}
      <Card label={t("tg.today")} icon="sun" hue="var(--accent)">
        <div className="tg-ring" style={{ "--v": String(p.total ? p.done / p.total : 0) } as CSSProperties}>
          <svg viewBox="0 0 100 100" aria-hidden>
            <circle cx="50" cy="50" r="42" className="tg-ring-off" />
            <circle cx="50" cy="50" r="42" className="tg-ring-on" pathLength={100} />
          </svg>
          <span className="tg-ring-mid">
            <b className="figure tabular" dir="ltr">
              {pct}
              <small>{lang === "ar" ? "٪" : "%"}</small>
            </b>
          </span>
        </div>
        <p className="tg-foot tabular">{t("tg.ofDone", { n: p.done, total: p.total })}</p>
      </Card>

      {/* Water: a glass that fills, logged right here. */}
      {p.water && p.waterGoal > 0 && (
        <Card label={t("tg.water")} icon="drop" hue="var(--c-water)">
          <div className="tg-water">
            <svg viewBox="0 0 44 64" className="tg-glass" aria-hidden style={{ "--v": String(Math.min(1, p.waterN / p.waterGoal)) } as CSSProperties}>
              <defs>
                <clipPath id="tg-glass-clip">
                  <path d="M5 4 H39 L35 60 H9 Z" />
                </clipPath>
              </defs>
              <g clipPath="url(#tg-glass-clip)">
                <rect x="0" y="0" width="44" height="64" className="tg-glass-bg" />
                <rect x="0" y="0" width="44" height="64" className="tg-glass-fill" />
              </g>
              <path d="M5 4 H39 L35 60 H9 Z" className="tg-glass-edge" />
            </svg>
            <div>
              <p className="tg-big figure tabular" dir="ltr">
                {p.waterN}
                <small>/{p.waterGoal}</small>
              </p>
              <div className="tg-dots" aria-hidden>
                {Array.from({ length: Math.min(12, p.waterGoal) }, (_, i) => (
                  <i key={i} data-on={i < p.waterN ? "1" : undefined} />
                ))}
              </div>
            </div>
          </div>
          <div className="tg-steppers">
            <button type="button" className="tg-step press" disabled={!p.water.counter?.canMinus} aria-label={p.water.counter?.minusLabel} onClick={() => p.water!.counter?.onMinus()}>
              <Icon name="minus" className="size-4" />
            </button>
            <button type="button" className="tg-step tg-step-on press" aria-label={p.water.counter?.plusLabel} onClick={(e) => p.water!.onTap(e.currentTarget)}>
              <Icon name="plus" className="size-4" />
            </button>
          </div>
        </Card>
      )}

      {/* What's next, or the evening check-in. */}
      {p.evening ? (
        <button type="button" className="card tg-card tg-wide tg-next press" onClick={p.evening.onOpen}>
          <span className="tg-next-ico" aria-hidden>🌙</span>
          <span className="min-w-0 flex-1 text-start">
            <span className="tg-label-s">{t("eve.title")}</span>
            <span className="block truncate font-bold text-ink">{countWords(t("eve.row", { n: p.evening.n }), lang)}</span>
          </span>
          <Icon name="chevronRight" className="flip-rtl size-4 text-ink-3" />
        </button>
      ) : p.next ? (
        <div className="card tg-card tg-wide tg-next" data-late={p.next.late ? "1" : undefined}>
          <span className="tg-next-ico" aria-hidden>{p.next.item.emoji}</span>
          <span className="min-w-0 flex-1">
            <span className="tg-label-s">
              {t(p.next.late ? "hb.late" : "hb.next")} · <time className="tabular">{p.next.time}</time>
            </span>
            <bdi className="block truncate font-bold text-ink">{p.next.item.title}</bdi>
          </span>
          {!p.next.item.counter && (
            <button type="button" className="tg-tick press" aria-label={p.next.item.title} onClick={(e) => p.next!.item.onTap(e.currentTarget)}>
              <Icon name="check" className="size-5" />
            </button>
          )}
        </div>
      ) : null}

      {/* Sleep: last night big, the week as small bars. */}
      <Card label={t("tg.sleep")} icon="moon" hue="var(--c-sleep)" onTap={p.onSleep}>
        <p className="tg-big figure tabular" dir="ltr">
          {p.sleep != null ? p.sleep.toFixed(1).replace(/\.0$/, "") : "–"}
          <small>{t("ring.h")}</small>
        </p>
        <div className="tg-bars" aria-hidden>
          {p.sleepWeek.map((h, i) => (
            <i key={i} style={{ "--h": String(h == null ? 0.06 : Math.max(0.12, Math.min(1, h / 9))) } as CSSProperties} data-ok={h != null && h >= 7 ? "1" : undefined} />
          ))}
        </div>
        <p className="tg-foot">{p.sleep == null ? t("tg.logSleep") : t("tg.sevenNights")}</p>
      </Card>

      {/* Weight: the trend, and how far to the goal. */}
      <Card label={t("tg.weight")} icon="scale" hue="var(--c-food)" onTap={p.onWeigh}>
        <p className="tg-big figure tabular" dir="ltr">
          {p.weight ? p.weight.kg.toFixed(1) : "–"}
          <small>{t("glance.kg")}</small>
        </p>
        <div className="tg-goalbar" aria-hidden>
          <i style={{ "--v": String(p.weight?.frac ?? 0) } as CSSProperties} />
        </div>
        <p className="tg-foot">
          {!p.weight ? t("tg.weighIn") : p.weight.toGoal != null && p.weight.toGoal > 0.05 ? t("tg.toGoal", { n: p.weight.toGoal.toFixed(1) }) : t("tg.atGoal")}
        </p>
      </Card>

      {/* Habits, ticked here, with the last few days as dots. */}
      {p.habits.length > 0 && (
        <section className="card tg-card tg-wide" aria-label={t("tg.habits")}>
          <Head label={t("tg.habits")} icon="repeat" hue="var(--accent)" right={openHabits ? t("tg.left", { n: openHabits }) : t("tg.allDone")} />
          <ul className="tg-habits">
            {p.habits.map(({ item, history }) => (
              <li key={item.key}>
                <button
                  type="button"
                  className="tg-habit press"
                  data-done={item.done ? "1" : undefined}
                  aria-pressed={item.done}
                  onClick={(e) => {
                    vibrate(item.done ? "tap" : "tick");
                    item.onTap(e.currentTarget);
                  }}
                >
                  <span className="tg-check" aria-hidden>{item.done && <Icon name="check" className="size-4" />}</span>
                  <span className="tg-habit-emoji" aria-hidden>{item.emoji}</span>
                  <bdi className="min-w-0 flex-1 truncate text-start">{item.title}</bdi>
                  <span className="tg-hist" aria-hidden>
                    {history.map((d, i) => (
                      <i key={i} data-on={d ? "1" : undefined} />
                    ))}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Your head: open to-dos on top, the box to empty it below. */}
      {!p.winding && (
        <div className="tg-wide">
          <ClearYourHead today={p.today} open={p.tasks} />
        </div>
      )}

      {/* Everything else on today's list, one tile each. */}
      {p.rest.length > 0 && (
        <section className="card tg-card tg-wide" aria-label={t("tg.also")}>
          <Head label={t("tg.also")} icon="list" hue="var(--c-move)" />
          <div className="tg-tiles">
            {p.rest.map((item) => (
              <button
                key={item.key}
                type="button"
                className="tg-tile press"
                data-done={item.done ? "1" : undefined}
                onClick={(e) => item.onTap(e.currentTarget)}
              >
                <span className="tg-tile-emoji" aria-hidden>{item.done ? "✓" : item.emoji}</span>
                <bdi className="tg-tile-title">{item.title}</bdi>
                {item.sub && <span className="tg-tile-sub">{item.sub.split(" · ")[0]}</span>}
              </button>
            ))}
          </div>
        </section>
      )}

      <button type="button" className="tg-wide tg-timeline press" onClick={p.onTimeline}>
        <Icon name="clock" className="size-4" />
        {t("tg.timeline")}
      </button>
    </div>
  );
}

/** The count, tapped through days, weeks, Fridays and more, with the one orange button. */
function Countdown({ left, today, wedding, perWeek }: { left: number; today: Day; wedding: Day; perWeek: number }) {
  const { t, lang } = useI18n();
  const [idx, setIdx] = useState(0);
  const { unit, big } = heroCount(left, idx, today, wedding, perWeek);
  let label = left === 1 ? t("wedding.tomorrow") : left === 0 ? t("wedding.today") : left < 0 ? t("wedding.married") : "";
  if (big) {
    label = unit === "days" ? t("hero.days") : t(`hero.unit.${unit}` as Key, { n: perWeek });
    const joined = countWords(`${big} ${label}`, lang);
    if (joined.startsWith(`${big} `)) label = joined.slice(big.length + 1);
  }
  return (
    <div className="tg-hero-row">
      <p className="min-w-0">
        {big && <b className="tg-hero-num figure tabular">{big}</b>}
        <span className="tg-hero-unit">{label}</span>
      </p>
      {big && (
        <button
          type="button"
          className="tg-orange press"
          onClick={() => {
            vibrate("tap");
            setIdx((i) => i + 1);
          }}
        >
          {t("tg.another")}
        </button>
      )}
    </div>
  );
}

function Head({ label, icon, hue, right }: { label: string; icon: IconName; hue: string; right?: ReactNode }) {
  return (
    <div className="tg-head" style={{ "--hue": hue } as CSSProperties}>
      <span className="tg-ico" aria-hidden>
        <Icon name={icon} className="size-3.5" />
      </span>
      <span className="tg-label">{label}</span>
      {right && <span className="tg-right">{right}</span>}
    </div>
  );
}

function Card({ label, icon, hue, children, onTap }: { label: string; icon: IconName; hue: string; children: ReactNode; onTap?: () => void }) {
  const inner = (
    <>
      <Head label={label} icon={icon} hue={hue} />
      {children}
    </>
  );
  return onTap ? (
    <button type="button" className="card tg-card tg-half press text-start" style={{ "--hue": hue } as CSSProperties} onClick={onTap}>
      {inner}
    </button>
  ) : (
    <section className="card tg-card tg-half" style={{ "--hue": hue } as CSSProperties} aria-label={label}>
      {inner}
    </section>
  );
}

/** The last few days before today, oldest first, for a habit's dots. */
export function lastDays(today: Day, n: number): Day[] {
  return Array.from({ length: n }, (_, i) => addDays(today, i - n));
}

