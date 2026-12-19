"use client";

import { useState, type CSSProperties, type ReactNode } from "react";
import { addDays, daysBetween, formatDay, type Day } from "@/lib/dates";
import { vibrate } from "@/lib/haptics";
import { countWords, type Key } from "@/lib/i18n";
import { useI18n } from "@/lib/useI18n";
import type { Readiness } from "@/lib/working";
import { Icon, type IconName } from "../Icon";
import { ClearYourHead } from "./ClearYourHead";
import { heroCount } from "./clean/WeddingHero";
import type { TodoItem } from "./TodoList";

export interface GridNext {
  item: TodoItem;
  time: string;
  late: boolean;
}

const SLEEP_GOAL = 8;
const SLEEP_TOP = 9;

/**
 * Today as a grid of cards you take in at once: one big figure or picture per card,
 * logging right on the card, every number with the context that makes it mean something.
 */
export function TodayGrid(p: {
  today: Day;
  done: number;
  total: number;
  left: number;
  wedding: Day;
  start: Day;
  perWeek: number;
  ready: Readiness | null;
  nextMilestone: { title: string; day: Day } | null;
  week: { day: Day; level: number | null }[];
  weight: { kg: number; start: number; goal: number | null; frac: number | null; week: number | null } | null;
  onWeigh: () => void;
  next: GridNext | null;
  evening: { n: number; onOpen: () => void } | null;
  water: TodoItem | null;
  waterN: number;
  waterGoal: number;
  waterMl: number;
  sleep: number | null;
  sleepWeek: { day: Day; h: number | null }[];
  bed: string;
  wake: string | null;
  onSleep: () => void;
  habits: { item: TodoItem; history: boolean[] }[];
  tasks: TodoItem[];
  rest: TodoItem[];
  onTimeline: () => void;
  winding: boolean;
}) {
  const { t, lang } = useI18n();
  const habitsDone = p.habits.filter((h) => h.item.done).length;
  const openHabits = p.habits.length - habitsDone;
  const span = Math.max(1, daysBetween(p.start, p.wedding));
  const gone = Math.max(0, Math.min(1, daysBetween(p.start, p.today) / span));
  const rings = [
    { id: "day", label: t("tg.rDay"), v: p.total ? p.done / p.total : 0, hue: "var(--c-food)", text: `${p.done}/${p.total}` },
    ...(p.waterGoal > 0 ? [{ id: "water", label: t("tg.water"), v: p.waterN / p.waterGoal, hue: "var(--c-water)", text: `${p.waterN}/${p.waterGoal}` }] : []),
    { id: "sleep", label: t("tg.sleep"), v: (p.sleep ?? 0) / SLEEP_GOAL, hue: "var(--c-sleep)", text: p.sleep != null ? `${p.sleep}${t("ring.h")}` : "–" },
  ];
  const pct = p.total ? Math.round((p.done / p.total) * 100) : 0;
  const pctSign = lang === "ar" ? "٪" : "%";

  return (
    <div className="tg">
      {/* This week: each day a tiny ring of how its habits went, today lit. */}
      <section className="card tg-card tg-wide tg-weekcard" aria-label={formatDay(p.today, { month: "long", year: "numeric" })}>
        <ol className="tg-week">
          {p.week.map((w) => (
            <li key={w.day} data-today={w.day === p.today ? "1" : undefined} data-future={w.day > p.today ? "1" : undefined}>
              <span className="tg-wd">{formatDay(w.day, { weekday: "narrow" })}</span>
              <span className="tg-dayring" style={{ "--v": String(w.level ?? 0) } as CSSProperties}>
                <svg viewBox="0 0 36 36" aria-hidden>
                  <circle cx="18" cy="18" r="15" className="off" />
                  {w.level != null && w.level > 0 && <circle cx="18" cy="18" r="15" className="on" pathLength={100} />}
                </svg>
                <b className="tabular">{Number(w.day.slice(8))}</b>
              </span>
            </li>
          ))}
        </ol>
      </section>

      {/* The countdown: the one dark hero, with where you are on the road to the day. */}
      <section className="card tg-card tg-wide tg-hero" aria-label={t("tg.wedding")}>
        <div className="tg-hero-top">
          <span className="tg-hero-label">{formatDay(p.wedding, { weekday: "long", day: "numeric", month: "long" })}</span>
          {p.ready && p.left > 0 && (
            <span className="tg-hero-ready">
              {t("tg.ready")} <b className="tabular">{p.ready.score}</b>
              {p.ready.change ? <span> {p.ready.change > 0 ? "↑" : "↓"}{Math.abs(p.ready.change)}</span> : null}
            </span>
          )}
        </div>
        <Countdown left={p.left} today={p.today} wedding={p.wedding} perWeek={p.perWeek} />
        {p.left > 0 && (
          <>
            <div className="tg-road" aria-hidden>
              <i style={{ "--v": String(gone) } as CSSProperties} />
            </div>
            <div className="tg-road-ends">
              <span>{t("tg.started", { d: formatDay(p.start, { day: "numeric", month: "short" }) })}</span>
              <span className="tabular">{Math.round(gone * 100)}{pctSign}</span>
            </div>
          </>
        )}
        {p.nextMilestone && (
          <div className="tg-milestone">
            <span className="tg-milestone-dot" aria-hidden />
            <span className="min-w-0 flex-1 truncate">{p.nextMilestone.title}</span>
            <span className="tabular shrink-0">{formatDay(p.nextMilestone.day, { day: "numeric", month: "short" })}</span>
          </div>
        )}
      </section>

      {/* The day: three rings, what's done, water and sleep. */}
      <Card label={t("tg.today")} icon="sun" hue="var(--accent)">
        <div className="tg-rings">
          <svg viewBox="0 0 100 100" aria-hidden>
            {rings.map((r, i) => {
              const rad = 45 - i * 10.5;
              return (
                <g key={r.id} style={{ "--hue": r.hue, "--v": String(Math.min(1, r.v)) } as CSSProperties}>
                  <circle cx="50" cy="50" r={rad} className="off" />
                  {r.v > 0 && <circle cx="50" cy="50" r={rad} className="on" pathLength={100} />}
                </g>
              );
            })}
          </svg>
          <b className="tg-rings-mid figure tabular" dir="ltr">
            {pct}
            <small>{pctSign}</small>
          </b>
        </div>
        <ul className="tg-legend">
          {rings.map((r) => (
            <li key={r.id} style={{ "--hue": r.hue } as CSSProperties}>
              <i aria-hidden />
              <span>{r.label}</span>
              <b className="tabular" dir="ltr">{r.text}</b>
            </li>
          ))}
        </ul>
      </Card>

      {/* Water: the glass is the picture, logged right here. */}
      {p.water && p.waterGoal > 0 ? (
        <Card label={t("tg.water")} icon="drop" hue="var(--c-water)">
          <div className="tg-water">
            <svg viewBox="0 0 64 88" className="tg-glass" preserveAspectRatio="xMidYMid meet" aria-hidden style={{ "--v": String(Math.min(1, p.waterN / p.waterGoal)) } as CSSProperties}>
              <defs>
                <clipPath id="tg-glass-clip">
                  <path d="M6 6 H58 L52 82 H12 Z" />
                </clipPath>
              </defs>
              <g clipPath="url(#tg-glass-clip)">
                <rect x="0" y="0" width="64" height="88" className="tg-glass-bg" />
                <rect x="0" y="0" width="64" height="88" className="tg-glass-fill" />
                {Array.from({ length: Math.max(0, p.waterGoal - 1) }, (_, i) => (
                  <line key={i} x1="8" x2="18" y1={82 - ((i + 1) * 76) / p.waterGoal} y2={82 - ((i + 1) * 76) / p.waterGoal} className="tg-glass-tick" />
                ))}
              </g>
              <path d="M6 6 H58 L52 82 H12 Z" className="tg-glass-edge" />
            </svg>
            <div className="min-w-0">
              <p className="tg-big figure tabular" dir="ltr">
                {p.waterN}
                <small>/{p.waterGoal}</small>
              </p>
              <p className="tg-sub tabular">{t("tg.litres", { n: ((p.waterN * p.waterMl) / 1000).toFixed(1) })}</p>
            </div>
          </div>
          <div className="tg-steppers">
            <button type="button" className="tg-step press" disabled={!p.water.counter?.canMinus} aria-label={p.water.counter?.minusLabel} onClick={() => p.water!.counter?.onMinus()}>
              <Icon name="minus" className="size-5" />
            </button>
            <button type="button" className="tg-step tg-step-on press" aria-label={p.water.counter?.plusLabel} onClick={(e) => p.water!.onTap(e.currentTarget)}>
              <Icon name="plus" className="size-5" />
              <span>{t("tg.glass")}</span>
            </button>
          </div>
        </Card>
      ) : (
        <Card label={t("tg.habits")} icon="repeat" hue="var(--accent)">
          <p className="tg-big figure tabular" dir="ltr">
            {habitsDone}
            <small>/{p.habits.length}</small>
          </p>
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

      {/* Sleep: last night big, bed and wake, a week of bars against the 8-hour line. */}
      <Card label={t("tg.sleep")} icon="moon" hue="var(--c-sleep)" onTap={p.onSleep}>
        <p className="tg-big figure tabular" dir="ltr">
          {p.sleep != null ? String(p.sleep) : "–"}
          <small>{t("ring.h")}</small>
        </p>
        <p className="tg-sub tabular">
          {p.sleep == null ? t("tg.logSleep") : t("tg.bedWake", { bed: p.bed, wake: p.wake ?? "–" })}
        </p>
        <div className="tg-bars" aria-hidden style={{ "--goal": String(SLEEP_GOAL / SLEEP_TOP) } as CSSProperties}>
          <span className="tg-goal" />
          {p.sleepWeek.map((s) => (
            <span key={s.day} className="tg-bar" data-today={s.day === p.today ? "1" : undefined}>
              <i style={{ "--h": String(s.h == null ? 0 : Math.max(0.08, Math.min(1, s.h / SLEEP_TOP))) } as CSSProperties} data-ok={s.h != null && s.h >= 7 ? "1" : undefined} />
              <em>{formatDay(s.day, { weekday: "narrow" })}</em>
            </span>
          ))}
        </div>
      </Card>

      {/* Weight: the trend, this week's change, and the bar from start to goal. */}
      <Card label={t("tg.weight")} icon="scale" hue="var(--c-food)" onTap={p.onWeigh}>
        <p className="tg-big figure tabular" dir="ltr">
          {p.weight ? p.weight.kg.toFixed(1) : "–"}
          <small>{t("glance.kg")}</small>
        </p>
        <p className="tg-sub tabular">
          {!p.weight ? (
            t("tg.weighIn")
          ) : p.weight.week == null ? (
            t("tg.trend")
          ) : (
            <span className={p.weight.week <= 0 ? "tg-down" : "tg-up"}>
              {p.weight.week <= 0 ? "↓" : "↑"} {Math.abs(p.weight.week).toFixed(1)} {t("tg.thisWeek")}
            </span>
          )}
        </p>
        {p.weight && p.weight.goal != null && (
          <>
            <div className="tg-goalbar" aria-hidden>
              <i style={{ "--v": String(p.weight.frac ?? 0) } as CSSProperties} />
            </div>
            <div className="tg-goal-ends tabular">
              <span>{p.weight.start}</span>
              <span>{t("tg.goalKg", { n: p.weight.goal })}</span>
            </div>
          </>
        )}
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
                  <span className="min-w-0 flex-1 text-start">
                    <bdi className="block truncate">{item.title}</bdi>
                    {item.time && <span className="tg-habit-time tabular">{item.time}</span>}
                  </span>
                  <span className="tg-hist" aria-hidden>
                    {history.map((d, i) => (
                      <i key={i} data-on={d ? "1" : undefined} />
                    ))}
                    <i data-on={item.done ? "1" : undefined} data-today="1" />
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
          <Head label={t("tg.also")} icon="list" hue="var(--c-move)" right={t("tg.left", { n: p.rest.filter((r) => !r.done).length })} />
          <div className="tg-tiles">
            {p.rest.map((item) => (
              <button
                key={item.key}
                type="button"
                className="tg-tile press"
                data-done={item.done ? "1" : undefined}
                onClick={(e) => item.onTap(e.currentTarget)}
              >
                <span className="tg-tile-top">
                  <span className="tg-tile-emoji" aria-hidden>{item.emoji}</span>
                  <span className="tg-tile-tick" aria-hidden>{item.done && <Icon name="check" className="size-3" />}</span>
                </span>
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

/** The count, tapped through days, weeks, Fridays and more with a small chip. */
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
      {big && <b className="tg-hero-num figure tabular">{big}</b>}
      <span className="tg-hero-unit">{label}</span>
      {big && (
        <button
          type="button"
          className="tg-orange press"
          aria-label={t("tg.another")}
          onClick={() => {
            vibrate("tap");
            setIdx((i) => i + 1);
          }}
        >
          <Icon name="repeat" className="size-4" />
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
