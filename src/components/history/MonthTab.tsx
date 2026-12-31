"use client";
import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import type { Habit, Machine, WorkoutSet } from "@/lib/db";
import { addDays, addMonths, dayRange, formatDay, monthEnd, monthStart, type Day } from "@/lib/dates";
import { show } from "@/lib/duo/overlay";
import { vibrate } from "@/lib/haptics";
import { trueStart } from "@/lib/habitMonth";
import { EMPTY_DAYS, useDoneDays, useEntries, useHabits, useMachines, useNotes, useSets, useSettings } from "@/lib/hooks";
import { displayName } from "@/lib/i18n";
import { lead, marksOf, shareOf, sumOf, type Mark } from "@/lib/monthLook";
import { isDue, scheduleOf } from "@/lib/schedule";
import type { StatId } from "@/lib/stats";
import { dayIsAway } from "@/lib/streaks";
import { useI18n } from "@/lib/useI18n";
import { summarize } from "@/lib/workouts";
import { Icon } from "../Icon";
import { nextTabId } from "../Segments";
import { Bean } from "../us/Bean";
import { LOOK, told, useSeries } from "../us/health/data";
import { Rings } from "../us/health/Rings";
import { MOOD_FACES } from "../us/health/Tiles";
import type { Us } from "../us/useUs";

type Cell = { day: Day; /** 0 to 1, null where nothing was asked. */ v: number | null; mark?: Mark };
const FACTS: StatId[] = ["sleep", "steps", "water", "weight", "drinks"];

/** A month at a glance: how much of it was kept, every day as a disc that is as full as it was, and the day that was picked. */
export function MonthTab({ us, onMonth }: { us: Us; onMonth: (first: Day) => void }) {
  const { w, lang, dir, today, myRole } = us, { t } = useI18n();
  const settings = useSettings(), lists = useHabits(), done = useDoneDays(), series = useSeries(today);
  const [month, setMonth] = useState<Day>(() => monthStart(today)), [way, setWay] = useState<"on" | "back" | null>(null);
  const [only, setOnly] = useState<string | null>(null);
  const [picked, setPicked] = useState<Day | null>(null);
  const all = useMemo<Habit[]>(() => (lists && settings ? [...lists.habits, ...(settings.supplementsEnabled ? lists.supplements : [])] : []), [lists, settings]);
  const got = useMemo(() => {
    if (!settings || !lists || !done) return null;
    const away = (d: Day) => dayIsAway(d, settings.awayFrom, settings.awayUntil), kept = (h: Habit) => done.get(h.id) ?? EMPTY_DAYS;
    const plan = (h: Habit) => { const s = scheduleOf(h); return { ...s, startDay: trueStart(s, kept(h), away) }; };
    const plans = new Map(all.map((h) => [h.id, plan(h)]));
    const share = (d: Day): number | null => {
      if (d > today || away(d)) return null;
      const due = lists.habits.filter((h) => isDue(scheduleOf(h), d)); // counted like everywhere else in Life
      return due.length ? due.filter((h) => kept(h).has(d)).length / due.length : null;
    };
    /** Today isn't over, so an unfinished one isn't counted against the month. */
    const counted = (cells: Cell[]) => cells.map((c) => (c.day === today && c.v !== null && c.v < 1 ? null : c.v));
    const look = (from: Day) => {
      const cells: Cell[] = dayRange(from, monthEnd(from)).map((day) => ({ day, v: share(day) }));
      return { cells, ...shareOf(counted(cells)) };
    };
    const one = (h: Habit, from: Day) => {
      const marks = marksOf(from, plans.get(h.id)!, kept(h), today, away), x = sumOf(marks);
      return { cells: marks.map((mark): Cell => ({ day: mark.day, v: mark.is === "done" ? 1 : mark.is === "missed" || mark.is === "open" ? 0 : null, mark })), avg: x.due ? x.kept / x.due : null, full: x.kept, run: x.run };
    };
    const first = [settings.journeyStart, today, ...plans.values()].map((x) => (typeof x === "string" ? x : x.startDay)).sort()[0];
    return { look, one, kept, isOn: (h: Habit, d: Day) => isDue(plans.get(h.id)!, d), first: monthStart(first) };
  }, [settings, lists, done, all, today]);
  const grid = useRef<HTMLDivElement>(null);

  const go = (n: 1 | -1) => {
    const to = addMonths(month, n);
    if (!got || to < got.first || to > monthStart(today)) return vibrate("edge");
    vibrate("tick");
    setWay(n > 0 ? "on" : "back");
    setMonth(to); onMonth(to);
    setPicked(null);
  };
  // Pushed aside with a finger, too: the next month lies where the page reads on to.
  const step = useRef(go);
  useEffect(() => { step.current = go; });
  const ready = !!got;
  useEffect(() => {
    const el = grid.current;
    if (!el) return;
    let at: { x: number; y: number } | null = null;
    const down = (e: TouchEvent) => { const p = e.touches[0]; at = e.touches.length === 1 && p && p.clientX > 22 && p.clientX < innerWidth - 22 ? { x: p.clientX, y: p.clientY } : null; };
    const up = (e: TouchEvent) => {
      if (!at) return;
      const p = e.changedTouches[0];
      if (!p) { at = null; return; }
      const dx = p.clientX - at.x, dy = p.clientY - at.y;
      at = null;
      if (Math.abs(dx) > 48 && Math.abs(dx) > 1.6 * Math.abs(dy)) step.current((dx < 0) === (dir !== "rtl") ? 1 : -1);
    };
    const cancel = () => { at = null; };
    el.addEventListener("touchstart", down, { passive: true });
    el.addEventListener("touchend", up, { passive: true });
    el.addEventListener("touchcancel", cancel, { passive: true });
    return () => {
      el.removeEventListener("touchstart", down);
      el.removeEventListener("touchend", up);
      el.removeEventListener("touchcancel", cancel);
    };
  }, [dir, ready]);
  if (!got || !series) return <div className="u mm" aria-busy style={{ minHeight: "44rem" }} />;

  const h = all.find((x) => x.id === only), now = h ? got.one(h, month) : got.look(month), before = h ? got.one(h, addMonths(month, -1)) : got.look(addMonths(month, -1));
  const pct = now.avg === null ? null : Math.round(now.avg * 100), diff = pct === null || before.avg === null || addMonths(month, -1) < got.first ? null : pct - Math.round(before.avg * 100);
  const here = month === monthStart(today), sel = picked && picked >= month && picked <= monthEnd(month) ? picked : here ? today : monthEnd(month);
  const tabIds = ["__all", ...all.map((x) => x.id)];
  return (
    <section className={`u mm ${h ? "mm-one" : ""}`}>
      <header className={`mm-top st-paper ${myRole === "bride" ? "u-sun" : "u-blue"}`} data-paper>
        <div className="mm-nav">
          <button data-paper className="u-round" disabled={month <= got.first} aria-label={t("hist.prev")} onClick={() => go(-1)}><Icon name="chevronLeft" className="size-6" /></button>
          <h2 className="u-h" aria-live="polite">{formatDay(month, { month: "long" })}</h2>
          <button data-paper className="u-round" disabled={here} aria-label={t("hist.next")} onClick={() => go(1)}><Icon name="chevronRight" className="size-6" /></button>
        </div>
        <div className="mm-sum">
          <Rings size={132} width={15} parts={[{ id: "m", v: now.avg ?? 0, hue: "var(--p-mine)" }]}>{h ? <i className="mm-what" key={h.id} aria-hidden>{h.emoji}</i> : <Bean role={myRole} face={pct === null ? "look" : pct >= 80 ? "laugh" : pct >= 50 ? "happy" : "calm"} size={68} bust touch act={{ key: month, do: pct !== null && pct >= 80 ? "cheer" : "nod" }} />}</Rings>
          <div>
            <p className="mm-pct"><b className="u-big u-num" dir="ltr">{pct === null ? "–" : `${pct}%`}</b></p>
            <ul>
              <li><Icon name={h ? "check" : "star"} className="size-6" /><b className="u-num">{now.full}</b><span>{w(h ? "hd.tick" : "mon.full")}</span></li>
              <li><Icon name="flame" className="size-6" /><b className="u-num">{now.run}</b><span>{w("hab.run")}</span></li>
              {!!diff && <li data-up={diff > 0 || undefined}><Icon name={diff > 0 ? "up" : "down"} className="size-6" /><b className="u-num" dir="ltr">{Math.abs(diff)}%</b><span>{w("mon.last")}</span></li>}
            </ul>
          </div>
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: "0.45rem", marginTop: "0.55rem" }}>
          {!here && (
            <button type="button" className="st-chip-btn" data-paper onClick={() => { const cur = monthStart(today); vibrate("tick"); setWay("on"); setMonth(cur); onMonth(cur); setPicked(null); }}>
              {lang === "ar" ? "↺ هذا الشهر" : "↺ This month"}
            </button>
          )}
          <button type="button" className="st-chip-btn" data-paper onClick={() => { vibrate("tap"); show({ k: "month", start: month }); }}>
            {lang === "ar" ? "📖 قصة الشهر" : "📖 Month story"}
          </button>
        </div>
      </header>

      <div
        className="mm-who no-scrollbar"
        role="tablist"
        aria-label={t("hist.filter")}
        onKeyDown={(e) => {
          const next = nextTabId(tabIds, h?.id ?? "__all", e.key, dir === "rtl");
          if (!next) return;
          e.preventDefault();
          vibrate("tick");
          setOnly(next === "__all" ? null : next);
          const idx = tabIds.indexOf(next);
          const btn = e.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]')[idx];
          btn?.focus();
          btn?.scrollIntoView({ block: "nearest", inline: "center", behavior: "smooth" });
        }}
      >
        <button data-paper role="tab" aria-selected={!h} aria-label={t("hist.all")} onClick={() => { vibrate("tick"); setOnly(null); }}><span><Ring v={h ? got.look(month).avg : now.avg} /><Bean role={myRole} face="happy" size={40} bust /></span></button>
        {all.map((x) => { const v = got.one(x, month).avg; return <button key={x.id} data-paper role="tab" aria-selected={x.id === only} aria-label={displayName(x.name, lang)} onClick={(e) => { vibrate("tick"); setOnly(x.id === only ? null : x.id); e.currentTarget.scrollIntoView({ block: "nearest", inline: "center", behavior: "smooth" }); }}><span><Ring v={v} /><i aria-hidden>{x.emoji}</i></span></button>; })}
      </div>
      {h && <h3 className="u-h2 mm-name" key={h.id} dir="auto">{displayName(h.name, lang)}</h3>}

      <div className="mm-cal st-paper" data-paper ref={grid} data-no-swipe>
        {Array.from({ length: 7 }, (_, i) => <b key={i} aria-hidden>{formatDay(addDays(month, i - lead(month)), { weekday: "narrow" })}</b>)}
        <div key={`${month}${only}`} className="mm-days" data-way={way ?? undefined} role="grid" aria-label={formatDay(month, { month: "long", year: "numeric" })}>
          {Array.from({ length: lead(month) }, (_, i) => <span key={`x${i}`} aria-hidden />)}
          {now.cells.map(({ day, v, mark }, i) => (
            <button key={day} data-paper className="mm-day" disabled={day > today} aria-pressed={day === sel} aria-label={`${formatDay(day, { weekday: "long", day: "numeric", month: "long" })}${v === null ? "" : `: ${Math.round(v * 100)}%`}`}
              data-none={v === null || undefined} data-full={(v !== null && v >= 1) || undefined} data-from={mark?.from || undefined} data-to={mark?.to || undefined} data-today={day === today || undefined} style={{ "--v": v ?? 0, "--i": i } as CSSProperties}
              onClick={() => { if (day !== sel) vibrate("tick"); setPicked(day); }}><i><s /></i><em className="u-num">{i + 1}</em></button>
          ))}
        </div>
      </div>
      <OneDay key={sel} us={us} day={sel} habits={all.filter((x) => got.kept(x).has(sel) || got.isOn(x, sel))} done={(x) => got.kept(x).has(sel)} series={series} />
    </section>
  );
}

const Ring = ({ v }: { v: number | null }) => <svg viewBox="0 0 64 64" aria-hidden><circle cx={32} cy={32} r={28} pathLength={100} />{!!v && <circle cx={32} cy={32} r={28} pathLength={100} data-on strokeDasharray={`${Math.max(3, v * 100)} 100`} transform="rotate(-90 32 32)" />}</svg>;

function workoutLine(day: Day, sets: readonly WorkoutSet[], machines: readonly Machine[], lang: "en" | "ar"): string | null {
  const of = sets.filter((s) => s.day === day), ids = [...new Set(of.map((s) => s.machineId))];
  return ids.flatMap((id) => { const m = machines.find((x) => x.id === id); return m ? [`${m.emoji} ${displayName(m.name, lang)} ${summarize(of.filter((s) => s.machineId === id), m.kind, lang)}`] : []; }).join(" · ") || null;
}

/** The day that was picked: how it felt, its numbers, and which habits it had. Each leads to where it can be put right. */
function OneDay({ us, day, habits, done, series }: { us: Us; day: Day; habits: Habit[]; done: (h: Habit) => boolean; series: NonNullable<ReturnType<typeof useSeries>> }) {
  const { w, lang, today, myRole } = us, { t } = useI18n();
  const sets = useSets(), machines = useMachines(), notes = useNotes(), journal = useEntries("journal");
  const mood = series.mood.get(day), gym = sets && machines ? workoutLine(day, sets, machines, lang) : null;
  // What was written that day: journal pages first, an older note when there's no page.
  const text = (journal ?? []).filter((e) => e.day === day).map((e) => String(e.data.text ?? "").trim()).filter(Boolean).join("\n\n") || notes?.get(day) || "";
  const facts = FACTS.flatMap((id) => { const v = series[id].get(day); return v === undefined ? [] : [{ id, v }]; });
  return (
    <section className="mm-card st-paper" data-paper>
      <header>
        <Bean role={myRole} face={mood ? MOOD_FACES[Math.round(mood) - 1] : "calm"} size={64} bust touch />
        <h3 className="u-h2">{day === today ? w("me.today") : formatDay(day, { weekday: "long", day: "numeric", month: "long" })}</h3>
      </header>
      {facts.length > 0 && <div className="mm-facts">{facts.map(({ id, v }) => <button key={id} data-paper style={{ "--hue": LOOK[id].hue } as CSSProperties} aria-label={`${w(`st.${id}`)}: ${told(id, v)}`} onClick={() => { vibrate("tap"); show({ k: "stat", id }); }}><i><Icon name={LOOK[id].icon} className="size-5" /></i><b className="u-num" dir="ltr">{told(id, v)}</b></button>)}</div>}
      {habits.length > 0 && <div className="mm-habs">{habits.map((h) => { const on = done(h); return <button key={h.id} data-paper data-on={on || undefined} aria-label={`${displayName(h.name, lang)}${on ? " ✓" : ""}`} onClick={() => { vibrate("tap"); show({ k: "habits", id: h.id }); }}><i aria-hidden>{h.emoji}{on && <span><Icon name="check" className="size-4" /></span>}</i><b dir="auto">{displayName(h.name, lang)}</b></button>; })}</div>}
      {gym && <p className="mm-gym">{gym}</p>}
      {text && <p className="mm-text" dir="auto">{text}</p>}
      {!facts.length && !habits.length && !gym && !text && <p>{t("hist.nothing")}</p>}
      <div style={{ display: "flex", flexWrap: "wrap", gap: "0.45rem", marginTop: "0.55rem" }}>
        <button type="button" className="st-chip-btn" data-paper onClick={() => { vibrate("tap"); show({ k: "evening", day }); }}>
          {lang === "ar" ? "🌙 مراجعة اليوم" : "🌙 Evening log"}
        </button>
        {us.s.phase === "paired" && (
          <button type="button" className="st-chip-btn" data-paper onClick={() => { vibrate("tap"); show({ k: "day", day }); }}>
            {lang === "ar" ? "🌸 يومنا" : "🌸 Our day"}
          </button>
        )}
      </div>
    </section>
  );
}
