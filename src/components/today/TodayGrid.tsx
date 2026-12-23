"use client";

import { useState, type CSSProperties, type ReactNode } from "react";
import { addDays, daysBetween, formatDay, type Day } from "@/lib/dates";
import { vibrate } from "@/lib/haptics";
import { countWords, type Key } from "@/lib/i18n";
import { useI18n } from "@/lib/useI18n";
import type { Readiness } from "@/lib/working";
import { Icon } from "../Icon";
import { Glass } from "../us/log/art";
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
  const bars = [
    { id: "day", label: t("tg.rDay"), v: p.total ? p.done / p.total : 0, text: `${p.done}/${p.total}` },
    ...(p.waterGoal > 0 ? [{ id: "water", label: t("tg.water"), v: p.waterN / p.waterGoal, text: `${p.waterN}/${p.waterGoal}` }] : []),
    { id: "sleep", label: t("tg.sleep"), v: (p.sleep ?? 0) / SLEEP_GOAL, text: p.sleep != null ? `${p.sleep}${t("ring.h")}` : "–" },
  ];
  const pct = p.total ? Math.round((p.done / p.total) * 100) : 0;
  const pctSign = lang === "ar" ? "٪" : "%";

  return (
    <div className="dy-grid">
      <section className="dy-card dy-wide dy-weekcard" aria-label={formatDay(p.today, { month: "long", year: "numeric" })}>
        <ol className="dy-week">
          {p.week.map((w) => (
            <li key={w.day} data-today={w.day === p.today ? "1" : undefined} data-future={w.day > p.today ? "1" : undefined}>
              <span className="dy-wd">{formatDay(w.day, { weekday: "narrow" })}</span>
              <b className="u-num">{Number(w.day.slice(8))}</b>
              <i style={{ "--v": String(w.level ?? 0) } as CSSProperties} data-on={w.level != null && w.level > 0 ? "1" : undefined} />
            </li>
          ))}
        </ol>
      </section>

      <section className="dy-card dy-wide dy-hero" aria-label={t("tg.wedding")}>
        <div className="dy-hero-top">
          <span>{formatDay(p.wedding, { weekday: "long", day: "numeric", month: "long" })}</span>
          {p.ready && p.left > 0 && (
            <span className="dy-ready">
              {t("tg.ready")} <b className="u-num">{p.ready.score}</b>
              {p.ready.change ? <span> {p.ready.change > 0 ? "↑" : "↓"}{Math.abs(p.ready.change)}</span> : null}
            </span>
          )}
        </div>
        <Countdown left={p.left} today={p.today} wedding={p.wedding} perWeek={p.perWeek} />
        {p.left > 0 && (
          <>
            <div className="u-bar dy-road" aria-hidden>
              <i style={{ width: `${gone * 100}%`, background: "var(--u-blue-body)" }} />
            </div>
            <div className="dy-ends">
              <span>{t("tg.started", { d: formatDay(p.start, { day: "numeric", month: "short" }) })}</span>
              <span className="u-num">{Math.round(gone * 100)}{pctSign}</span>
            </div>
          </>
        )}
        {p.nextMilestone && (
          <div className="dy-mile">
            <span className="u-grow">{p.nextMilestone.title}</span>
            <span className="u-num">{formatDay(p.nextMilestone.day, { day: "numeric", month: "short" })}</span>
          </div>
        )}
      </section>

      <Card label={t("tg.today")}>
        <p className="dy-big u-num" dir="ltr">
          {pct}
          <small>{pctSign}</small>
        </p>
        <ul className="dy-bars">
          {bars.map((r) => (
            <li key={r.id}>
              <span>{r.label}</span>
              <b className="u-num" dir="ltr">{r.text}</b>
              <span className="u-bar" aria-hidden>
                <i style={{ width: `${Math.min(1, r.v) * 100}%`, background: r.id === "water" ? "#6db8f2" : r.id === "sleep" ? "#8577f0" : "var(--u-blue-body)" }} />
              </span>
            </li>
          ))}
        </ul>
      </Card>

      {p.water && p.waterGoal > 0 ? (
        <Card label={t("tg.water")} onTap={() => p.water!.onTap()}>
          <div className="dy-water">
            <Glass full={p.waterN / p.waterGoal} width={52} />
            <div>
              <p className="dy-big u-num" dir="ltr">
                {p.waterN}
                <small>/{p.waterGoal}</small>
              </p>
              <p className="dy-sub u-num">{t("tg.litres", { n: ((p.waterN * p.waterMl) / 1000).toFixed(1) })}</p>
            </div>
          </div>
        </Card>
      ) : (
        <Card label={t("tg.habits")}>
          <p className="dy-big u-num" dir="ltr">
            {habitsDone}
            <small>/{p.habits.length}</small>
          </p>
        </Card>
      )}

      {p.evening ? (
        <button type="button" className="dy-card dy-wide dy-next" onClick={p.evening.onOpen}>
          <span className="dy-next-ico" aria-hidden>🌙</span>
          <span className="u-grow">
            <span className="dy-kicker">{t("eve.title")}</span>
            <span className="dy-next-title">{countWords(t("eve.row", { n: p.evening.n }), lang)}</span>
          </span>
          <Icon name="chevronRight" className="flip-rtl size-5" />
        </button>
      ) : p.next ? (
        <div className="dy-card dy-wide dy-next" data-late={p.next.late ? "1" : undefined}>
          <span className="dy-next-ico" aria-hidden>{p.next.item.emoji}</span>
          <span className="u-grow">
            <span className="dy-kicker">
              {t(p.next.late ? "hb.late" : "hb.next")} · <time className="u-num">{p.next.time}</time>
            </span>
            <bdi className="dy-next-title">{p.next.item.title}</bdi>
          </span>
          {p.next.item.kind === "task" && (
            <button type="button" className="u-tick" aria-label={p.next.item.title} onClick={(e) => p.next!.item.onTap(e.currentTarget)}>
              <Icon name="check" className="size-5" />
            </button>
          )}
        </div>
      ) : null}

      <Card label={t("tg.sleep")} onTap={p.onSleep}>
        <p className="dy-big u-num" dir="ltr">
          {p.sleep != null ? String(p.sleep) : "–"}
          <small>{t("ring.h")}</small>
        </p>
        <p className="dy-sub u-num">
          {p.sleep == null ? t("tg.logSleep") : t("tg.bedWake", { bed: p.bed, wake: p.wake ?? "–" })}
        </p>
        <div className="dy-sleep" aria-hidden style={{ "--goal": String(SLEEP_GOAL / SLEEP_TOP) } as CSSProperties}>
          <span className="dy-goal" />
          {p.sleepWeek.map((s) => (
            <span key={s.day} className="dy-sleep-bar" data-today={s.day === p.today ? "1" : undefined}>
              <i style={{ "--h": String(s.h == null ? 0 : Math.max(0.08, Math.min(1, s.h / SLEEP_TOP))) } as CSSProperties} data-ok={s.h != null && s.h >= 7 ? "1" : undefined} />
              <em>{formatDay(s.day, { weekday: "narrow" })}</em>
            </span>
          ))}
        </div>
      </Card>

      <Card label={t("tg.weight")} onTap={p.onWeigh}>
        <p className="dy-big u-num" dir="ltr">
          {p.weight ? p.weight.kg.toFixed(1) : "–"}
          <small>{t("glance.kg")}</small>
        </p>
        <p className="dy-sub u-num">
          {!p.weight ? (
            t("tg.weighIn")
          ) : p.weight.week == null ? (
            t("tg.trend")
          ) : (
            <span data-down={p.weight.week <= 0 ? "1" : undefined}>
              {p.weight.week <= 0 ? "↓" : "↑"} {Math.abs(p.weight.week).toFixed(1)} {t("tg.thisWeek")}
            </span>
          )}
        </p>
        {p.weight && p.weight.goal != null && (
          <>
            <div className="u-bar dy-goalbar" aria-hidden>
              <i style={{ width: `${(p.weight.frac ?? 0) * 100}%`, background: "var(--u-sun)" }} />
            </div>
            <div className="dy-ends u-num">
              <span>{p.weight.start}</span>
              <span>{t("tg.goalKg", { n: p.weight.goal })}</span>
            </div>
          </>
        )}
      </Card>

      {p.habits.length > 0 && (
        <section className="dy-card dy-wide" aria-label={t("tg.habits")}>
          <Head label={t("tg.habits")} right={openHabits ? t("tg.left", { n: openHabits }) : t("tg.allDone")} />
          <ul className="dy-habits">
            {p.habits.map(({ item, history }) => (
              <li key={item.key}>
                <button
                  type="button"
                  className="dy-habit"
                  data-done={item.done ? "1" : undefined}
                  aria-pressed={item.done}
                  onClick={(e) => {
                    vibrate(item.done ? "tap" : "tick");
                    item.onTap(e.currentTarget);
                  }}
                >
                  <span className="u-tick" data-on={item.done ? "true" : undefined} aria-hidden>{item.done && <Icon name="check" className="size-4" />}</span>
                  <span className="dy-habit-emoji" aria-hidden>{item.emoji}</span>
                  <span className="u-grow">
                    <bdi className="dy-habit-title">{item.title}</bdi>
                    {item.time && <span className="dy-sub u-num">{item.time}</span>}
                  </span>
                  <span className="dy-hist" aria-hidden>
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

      {!p.winding && (
        <div className="dy-wide">
          <ClearYourHead today={p.today} open={p.tasks} />
        </div>
      )}

      {p.rest.length > 0 && (
        <section className="dy-card dy-wide" aria-label={t("tg.also")}>
          <Head label={t("tg.also")} right={t("tg.left", { n: p.rest.filter((r) => !r.done).length })} />
          <div className="dy-tiles">
            {p.rest.map((item) => (
              <button
                key={item.key}
                type="button"
                className="dy-tile"
                data-done={item.done ? "1" : undefined}
                onClick={(e) => item.onTap(e.currentTarget)}
              >
                <span className="dy-tile-ico" aria-hidden>{item.emoji}</span>
                <bdi className="dy-tile-title">{item.title}</bdi>
                {item.sub && <span className="dy-sub">{item.sub.split(" · ")[0]}</span>}
              </button>
            ))}
          </div>
        </section>
      )}

      <button type="button" className="u-btn u-btn-soft dy-wide" onClick={p.onTimeline}>
        <Icon name="clock" className="size-5" />
        {t("tg.timeline")}
      </button>
    </div>
  );
}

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
    <div className="dy-hero-row">
      {big && <b className="dy-hero-num u-num">{big}</b>}
      <span className="dy-hero-unit">{label}</span>
      {big && (
        <button
          type="button"
          className="u-round u-mist dy-unit"
          aria-label={t("tg.another")}
          onClick={() => {
            vibrate("tap");
            setIdx((i) => i + 1);
          }}
        >
          <Icon name="repeat" className="size-5" />
        </button>
      )}
    </div>
  );
}

function Head({ label, right }: { label: string; right?: ReactNode }) {
  return (
    <div className="dy-head">
      <span className="dy-label">{label}</span>
      {right && <span className="dy-right">{right}</span>}
    </div>
  );
}

function Card({ label, children, onTap }: { label: string; children: ReactNode; onTap?: () => void }) {
  const inner = (
    <>
      <Head label={label} />
      {children}
    </>
  );
  return onTap ? (
    <button type="button" className="dy-card dy-half" onClick={onTap}>
      {inner}
    </button>
  ) : (
    <section className="dy-card dy-half" aria-label={label}>
      {inner}
    </section>
  );
}

/** The last few days before today, oldest first, for a habit's dots. */
export function lastDays(today: Day, n: number): Day[] {
  return Array.from({ length: n }, (_, i) => addDays(today, i - n));
}
