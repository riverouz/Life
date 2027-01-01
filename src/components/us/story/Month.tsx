"use client";
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { addDays, formatDay, monthEnd, weekday, type Day } from "@/lib/dates";
import { halfOn, halvesOf, sharedNow } from "@/lib/duo/habits";
import { show } from "@/lib/duo/overlay";
import { post } from "@/lib/duo/store";
import { markSeen, updatePrefs } from "@/lib/entries";
import { vibrate } from "@/lib/haptics";
import { useDoneDays, useHabits, usePrefs, useSettings, useWatchDays } from "@/lib/hooks";
import { dishArt, dishShown } from "@/lib/dishNames";
import { displayName } from "@/lib/i18n";
import { freshMonth, monthTale, monthToTell, PLACES, reached, type MonthPage, type MonthTale } from "@/lib/monthStory";
import { firstOn } from "@/lib/prefs";
import type { Plate } from "@/lib/table";
import { dayIsAway } from "@/lib/streaks";
import { toast } from "@/lib/toast";
import { Icon } from "../../Icon";
import { Bean } from "../Bean";
import { Disc } from "../habits/Two";
import { told, useSeries } from "../health/data";
import { MOOD_FACES } from "../health/Tiles";
import { Dish, usePlates } from "../food/Table";
import { useFindings, Went } from "../health/Together";
import { Over } from "../parts";
import type { Us } from "../useUs";

export const monthId = (start: Day) => `month-${start.slice(0, 7)}`;
const monthName = (start: Day) => formatDay(start, { month: "long" });

/** One month, told. Left out: the one worth telling now. A door to it does without its photos. */
export function useMonth(us: Us, asked?: Day, open = false) {
  const { today, s, me } = us, start = asked ?? monthToTell(today), last = monthEnd(start);
  const series = useSeries(today), lists = useHabits(), done = useDoneDays(), settings = useSettings(), watch = useWatchDays(start);
  const till = last < today ? last : today, found = useFindings(till, series), plates = usePlates(start, open ? till : addDays(start, -1));
  const shared = sharedNow(s).map((h) => h.id).join(), seat = me?.seat ?? 0, { halves } = s;
  return useMemo(() => {
    if (!series || !lists || !done || !settings || !watch || !found || !plates) return null;
    const whole = shared ? shared.split(",").reduce((n, id) => { const x = halvesOf(halves, id, seat); return n + [...x.mine].filter((d) => d >= start && d <= last && x.theirs.has(d)).length; }, 0) : 0;
    const km = new Map([...watch].flatMap(([d, x]) => (x.km ? [[d, x.km] as const] : [])));
    const tale = monthTale({ start, today, series, km, habits: lists.habits, done, away: (d) => dayIsAway(d, settings.awayFrom, settings.awayUntil), whole, found: found.list[0] ?? null, plates });
    return tale && { tale, start, whole, goals: found.goals, habits: found.habits };
  }, [series, lists, done, settings, watch, found, shared, halves, seat, start, last, today, plates]);
}

const TONE: Record<MonthPage, string> = { days: "m-mine", habit: "u-sun", nights: "m-night", walk: "m-green", weight: "u-mist", mood: "u-sun hh-soft", food: "u-coral hh-food", found: "u-skybg", two: "u-coral", next: "u-mist" };

/** The month in a few pictures. Nothing here says well done or not enough: it shows what there was. */
export function Month({ us, start: asked, close }: { us: Us; start?: Day; close: () => void }) {
  const { w, lang, myRole, theirRole, today, dir } = us;
  const got = useMonth(us, asked, true), prefs = usePrefs();
  const [at, setAt] = useState(0);
  const [shared, setShared] = useState(false);
  const [sharing, setSharing] = useState(false);
  const top = useRef<HTMLDivElement>(null);
  const pageCount = got?.tale.pages.length ?? 0;
  useEffect(() => {
    if (pageCount < 2) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
      const el = e.target as HTMLElement | null;
      if (el?.closest("input, textarea, [contenteditable]")) return;
      const step = (e.key === "ArrowRight" ? 1 : -1) * (dir === "rtl" ? -1 : 1);
      setAt((cur) => {
        const nextIdx = Math.max(0, Math.min(pageCount - 1, cur + step));
        if (nextIdx !== cur) {
          vibrate("tick");
          top.current?.closest(".u-over")?.scrollTo(0, 0);
        }
        return nextIdx;
      });
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [pageCount, dir]);
  if (!got) return null;
  const { tale: x, start } = got, page = x.pages[Math.min(at, x.pages.length - 1)], last = at >= x.pages.length - 1;
  const go = (n: number) => { setAt(n); top.current?.closest(".u-over")?.scrollTo(0, 0); };
  const done = () => { void markSeen(monthId(start)); close(); };
  const shareMonth = async () => {
    if (shared || sharing) return;
    setSharing(true);
    try {
      const body = `📖 ${monthName(start)}: ${Math.round(x.habits.avg)}% · ⭐ ${x.habits.full} · 🚶 ${Math.round(x.steps.km).toLocaleString("en-US")} km`;
      await post({ kind: "text", body });
      setShared(true);
      vibrate("done");
      toast("💬", lang === "ar" ? "انرسلت للشات" : "Shared to chat");
    } catch {
      toast("⚠️", lang === "ar" ? "تعذر الإرسال" : "Could not share");
    } finally {
      setSharing(false);
    }
  };
  const was = (now: number, then: number | null, tell: (n: number) => string, tiny: number) => then === null || Math.abs(now - then) < tiny ? null : <span className="m-was"><Icon name={now > then ? "up" : "down"} className="size-6" /><b className="u-num" dir="ltr">{tell(Math.abs(now - then))}</b> {w("mon.was")}</span>;
  const lead = (big: ReactNode, small: string, more?: ReactNode) => <div className="m-say"><h2><b className="u-big u-num" dir="ltr">{big}</b> <span>{small}</span></h2>{more}</div>;
  // The habit picked here leads from today on, or from the next month when this one is told while it runs.
  const from = start <= today && monthEnd(start) >= today ? addDays(monthEnd(start), 1) : today, next = { from, to: monthEnd(from) }, picked = firstOn(prefs.first, from);
  const body: Record<MonthPage, () => ReactNode> = {
    days: () => <>
      {lead(`${Math.round(x.habits.avg)}%`, w("mon.of"), was(x.habits.avg, x.habits.was, (n) => `${Math.round(n)}%`, 1))}
      <DaysPage x={x} today={today} />
      <div className="hh-foot"><span><b className="u-num">{x.habits.full}</b>{w("mon.full")}</span><Bean role={myRole} face={x.habits.full ? "laugh" : "happy"} size={112} bust touch act={{ key: 1, do: "cheer" }} /></div>
    </>,
    habit: () => x.star && <>
      <div className="m-star"><span className="m-medal"><i aria-hidden>{x.star.h.emoji}</i></span><Bean role={myRole} face="star" size={120} touch act={{ key: 1, do: ["party", "cheer"] }} /></div>
      <div className="m-say"><p>{w("mon.star")}</p><h2 className="u-h" dir="auto">{displayName(x.star.h.name, lang)}</h2></div>
      <ul className="hh-rows">{[x.star, ...x.others].map((k, i) => <li key={k.h.id}><i aria-hidden>{k.h.emoji}</i><span className="hh-rail"><s style={{ "--v": k.kept / k.due, "--i": i } as CSSProperties} /></span><b className="u-num" dir="ltr">{k.kept}/{k.due}</b></li>)}</ul>
    </>,
    nights: () => <>
      {lead(told("sleep", x.nights.avg), w("tale.nights"), was(x.nights.avg, x.nights.was, (n) => told("sleep", n), 0.1))}
      <Town x={x} rtl={dir === "rtl"}><Bean role={myRole} face="sleep" size={76} bust /></Town>
    </>,
    walk: () => <WalkPage us={us} x={x} lead={lead(Math.round(x.steps.km).toLocaleString("en-US"), w("mon.km"))} />,
    weight: () => x.weight && <WeightPage us={us} x={x} />,
    mood: () => <>
      <div className="m-say"><h2 className="u-h">{w("mon.mood")}</h2></div>
      <div className="hh-faces">{x.mood.counts.map((n, i) => { const hi = Math.max(1, ...x.mood.counts); return <span key={i} data-top={(n > 0 && n === hi) || undefined} style={{ "--v": n / hi, "--i": i } as CSSProperties}><b className="u-num">{n || ""}</b><i data-none={!n || undefined}><Bean role={myRole} face={MOOD_FACES[i]} size={60} bust act={n > 0 && n === hi ? { key: 1, do: "hop" } : undefined} /></i></span>; })}</div>
    </>,
    food: () => <>
      {lead(x.food.plates.length, w("table.on"))}
      <RoundTable plates={x.food.plates}><Bean role={myRole} face="yum" size={92} touch act={{ key: 1, do: "nod" }} /></RoundTable>
      {x.food.dishes.length > 0 && <ul className="hh-rows">{x.food.dishes.slice(0, 3).map((d, i) => <li key={d.key}><i aria-hidden>{dishArt(d.name)}</i><b className="u-grow dd-name" dir="auto">{dishShown(d.name, lang)}</b><b className="u-num" dir="ltr" style={{ "--i": i } as CSSProperties}>{d.n}×</b></li>)}</ul>}
    </>,
    found: () => x.found && <>
      <div className="m-say"><h2 className="u-h">{w("go")}</h2></div>
      <Went us={us} f={x.found} goals={got.goals} habits={got.habits} />
      <Bean role={myRole} face="look" size={150} touch className="m-mid" act={{ key: 1, do: "nod" }} />
      <p className="hh-note"><Icon name="spark" className="size-6" />{w("go.note")}</p>
    </>,
    two: () => <>
      <div className="m-pair"><Bean role={theirRole} face="love" look={3} size={150} touch act={{ key: 1, do: "cheer" }} /><Bean role={myRole} face="love" look={-3} size={150} touch act={{ key: 1, do: "cheer" }} /></div>
      <div className="m-say"><h2><b className="u-big u-num">{got.whole}</b> <span>{w("tale.whole")}</span></h2></div>
      {sharedNow(us.s).slice(0, 2).map((h) => { const two = halvesOf(us.s.halves, h.id, us.me?.seat ?? 0); return <section key={h.id} className="m-both st-paper" data-paper><h3 className="u-h2"><i aria-hidden>{h.emoji}</i> <bdi>{displayName(h.name, lang)}</bdi></h3><Calendar x={x} cell={(d) => <Disc small us={us} half={halfOn(two, d)} />} today={today} /></section>; })}
    </>,
    next: () => <>
      <Bean role={myRole} face={picked ? "star" : "look"} size={128} touch className="m-mid" act={{ key: picked ?? "", do: picked ? "party" : "nod" }} />
      <div className="m-say"><h2 className="u-h">{w("mon.next")}</h2><p>{w("tale.nextSub")}</p></div>
      <div className="k-lead m-pick"><div role="radiogroup" aria-label={w("mon.next")}>{x.next.map((k) => { const on = picked === k.h.id; return <span key={k.h.id} className="k-pick" data-on={on || undefined}><button role="radio" aria-checked={on} onClick={() => { vibrate(on ? "off" : "on"); void updatePrefs({ first: on ? null : { id: k.h.id, ...next } }); }}><i aria-hidden>{k.h.emoji}</i><b className="u-grow" dir="auto">{displayName(k.h.name, lang)}</b>{on ? <span className="k-flag u-pop"><Icon name="flag" className="size-5" /></span> : <small className="u-num" dir="ltr">{k.kept}/{k.due}</small>}</button></span>; })}</div></div>
    </>,
  };
  return (
    <Over title={<span className="m-title">{w("mon", { m: monthName(start) })}</span>} tone={`${TONE[page]} m-over`} turn={at ? () => go(at - 1) : null} onClose={done}>
      <div ref={top} className="a-dots" aria-label={`${at + 1} / ${x.pages.length}`}>{x.pages.map((p, i) => <i key={p} data-on={i <= at || undefined} />)}</div>
      <div key={page} className="m-page">{body[page]()}</div>
      <div className="u-foot" style={{ display: "grid", gap: "0.45rem" }}>
        {last && us.s.phase === "paired" && (
          <button type="button" className="st-chip-btn" data-paper disabled={shared || sharing} style={{ justifySelf: "center" }} onClick={() => void shareMonth()}>
            {shared ? (lang === "ar" ? "انرسلت للشات ✓" : "Shared ✓") : (lang === "ar" ? "💬 شارك ملخص الشهر" : "💬 Share month to chat")}
          </button>
        )}
        <button className="u-btn" onClick={() => { vibrate("tap"); if (last) done(); else go(at + 1); }}>{w(last ? "done" : "pair.next")}</button>
      </div>
    </Over>
  );
}

/** A table seen from above with the month's plates round it, photos first, and room for one who eats. */
function RoundTable({ plates, children }: { plates: readonly Plate[]; children: ReactNode }) {
  const rank = (p: Plate) => (p.photo ? 0 : p.name ? 1 : 2), shown = [...plates].reverse().sort((a, b) => rank(a) - rank(b)).filter((p, i, all) => p.photo || all.findIndex((q) => !q.photo && q.name === p.name) === i).slice(0, 9), n = shown.length;
  return (
    <div className="dd-round">
      {n > 0 && shown.map((p, i) => { const a = (i / n) * Math.PI * 2 - Math.PI / 2; return <span key={p.day + p.slot} style={{ left: `${50 + Math.cos(a) * 34}%`, top: `${50 + Math.sin(a) * 34}%`, "--i": i } as CSSProperties}><Dish photo={p.photo} name={p.name} /></span>; })}
      <b>{children}</b>
    </div>
  );
}
/** Every day of the month as a disc that is as full as its habits were. */
function DaysPage({ x, today }: { x: MonthTale; today: Day }) {
  return <Calendar x={x} today={today} cell={(d, i) => { const v = x.habits.v[i]; return <span className="hh-day" data-none={v === null || undefined} data-full={(v !== null && v >= 100) || undefined} style={{ "--v": (v ?? 0) / 100 } as CSSProperties}><s /><em className="u-num">{i + 1}</em></span>; }} />;
}
function Calendar({ x, today, cell }: { x: MonthTale; today: Day; cell: (d: Day, i: number) => ReactNode }) {
  const empty = (weekday(x.days[0]) + 1) % 7;
  return (
    <div className="hh-cal">
      {[6, 0, 1, 2, 3, 4, 5].map((n) => <b key={n} aria-hidden>{formatDay(`2026-12-${13 + n}` as Day, { weekday: "narrow" })}</b>)}
      {Array.from({ length: empty }, (_, i) => <span key={`x${i}`} />)}
      {x.days.map((d, i) => <span key={d} className="hh-cell" data-ahead={d > today || undefined} style={{ "--i": i } as CSSProperties}>{cell(d, i)}</span>)}
    </div>
  );
}

/** A town at night: a tower for every night, as tall as it was long. On the tallest one somebody sleeps. */
function Town({ x, rtl, children }: { x: MonthTale; rtl: boolean; children: ReactNode }) {
  const n = x.days.length, W = 340, H = 300, step = W / n, tall = (h: number) => 24 + Math.min(1, h / 10) * 200, X = (i: number) => (rtl ? W - (i + 1) * step : i * step);
  const peak = x.nights.long, hi = x.nights.v[peak] ?? 0;
  return (
    <div className="hh-town">
      <svg viewBox={`0 0 ${W} ${H}`} aria-hidden>
        {[[30, 34], [92, 60], [150, 20], [214, 48], [300, 88], [60, 100]].map(([a, b], i) => <circle key={i} cx={rtl ? W - a : a} cy={b} r={i % 2 ? 2 : 3} fill="#fff1c2" />)}
        <circle cx={rtl ? 44 : W - 44} cy={42} r={24} fill="#ffe9a8" /><circle cx={rtl ? 34 : W - 34} cy={36} r={20} fill="var(--m-sky, #232c5c)" />
        {x.nights.v.map((h, i) => { const t = h === null ? 10 : tall(h), top = i === peak; return (
          <g key={i} className="hh-tower" style={{ animationDelay: `${Math.min(i * 14, 400)}ms` }}>
            <rect x={X(i) + 0.8} y={H - t} width={step - 1.6} height={t + 8} rx={3} fill={h === null ? "#39457f" : top ? "#a99dff" : i % 3 === 1 ? "#5a63a8" : "#4a5597"} opacity={h === null ? 0.6 : 1} />
            {h !== null && Array.from({ length: Math.floor((t - 16) / 22) }, (_, k) => (i * 5 + k * 3) % 4 !== 0 && <rect key={k} x={X(i) + step / 2 - 2} y={H - t + 12 + k * 22} width={4} height={7} rx={1.500} fill="#ffd257" opacity={0.9} />)}
          </g>); })}
      </svg>
      <span className="hh-sleeper" style={{ left: `${(100 * (X(peak) + step / 2)) / W}%`, bottom: `${(100 * tall(hi)) / H}%` }}>{children}<b className="u-num" dir="ltr">{told("sleep", hi)}</b></span>
    </div>
  );
}

/** What the month's steps add up to on the map: a road out of Baghdad, with the places it would have passed. */
function WalkPage({ us, x, lead }: { us: Us; x: MonthTale; lead: ReactNode }) {
  const { w, myRole, dir } = us, { past, next } = reached(x.steps.km), rtl = dir === "rtl";
  // The last two passed and the one ahead are enough of a map.
  const shown = [...past.slice(-2), ...(next ? [next] : [])], from = past.length > 2 ? PLACES.find(([p]) => p === past.at(-3))![1] : 0, km = (p: string) => PLACES.find(([q]) => q === p)![1];
  const stops = [{ id: past.length > 2 ? past.at(-3)! : "baghdad", d: from }, ...shown.map((p) => ({ id: p, d: km(p) }))], n = stops.length;
  // Between two signs the way is as long as the drawing makes it, whatever the kilometres are.
  let seg = 0;
  while (seg < n - 2 && x.steps.km >= stops[seg + 1].d) seg++;
  const span = n > 1 ? Math.max(1, stops[seg + 1].d - stops[seg].d) : 1;
  const u = n > 1 ? Math.min(1, (seg + Math.min(1, Math.max(0, (x.steps.km - stops[seg].d) / span))) / (n - 1)) : 0;
  const Y = (t: number) => 316 - t * 280, side = (t: number) => 170 + Math.sin(t * Math.PI * 2.2) * 74, X = (t: number) => (rtl ? 340 - side(t) : side(t));
  const path = (to: number) => Array.from({ length: 41 }, (_, i) => (i / 40) * to).map((t, i) => `${i ? "L" : "M"}${X(t).toFixed(1)} ${Y(t).toFixed(1)}`).join("");
  return (
    <>
      {lead}
      {past.length > 0 ? <p className="hh-far">{w("mon.past", { p: w(`city.${past.at(-1)!}`) })}</p> : next && <p className="hh-far">{w("mon.on", { p: w(`city.${next}`) })}</p>}
      <div className="hh-map">
        <svg viewBox="0 0 340 340" aria-hidden>
          <path d={path(1)} fill="none" stroke="var(--u-paper)" strokeWidth={22} strokeLinecap="round" strokeLinejoin="round" opacity={0.75} />
          <path d={path(Math.max(0.01, u))} fill="none" stroke="var(--v-steps)" strokeWidth={22} strokeLinecap="round" strokeLinejoin="round" pathLength={1} className="v-draw" />
          <path d={path(1)} fill="none" stroke="#fff" strokeWidth={2.500} strokeDasharray="7 9" strokeLinecap="round" opacity={0.8} />
          {stops.map((p, i) => { const t = n > 1 ? i / (n - 1) : 0; return <circle key={p.id} cx={X(t)} cy={Y(t)} r={9} fill={t <= u ? "#ffc531" : "var(--u-paper)"} stroke={t <= u ? "#fff" : "color-mix(in srgb, var(--u-ink) 35%, transparent)"} strokeWidth={4} />; })}
        </svg>
        {stops.map((p, i) => { const t = n > 1 ? i / (n - 1) : 0, near = Math.abs(t - u) < 0.16, left = X(t) < 170 !== near; return <b key={p.id} className="hh-sign" data-side={left ? "right" : "left"} data-on={t <= u || undefined} style={{ [left ? "left" : "right"]: `${(100 * (left ? X(t) : 340 - X(t))) / 340}%`, top: `${(100 * Y(t)) / 340}%` }}>{w(`city.${p.id as "baghdad"}`)}</b>; })}
        <span className="k-me" style={{ left: `${(100 * X(u)) / 340}%`, top: `${(100 * Y(u)) / 340}%` }}><Bean role={myRole} face="laugh" size={70} touch act={{ key: 1, do: "cheer" }} /></span>
      </div>
      <div className="hh-foot"><span><b className="u-num" dir="ltr">{Math.round(x.steps.sum).toLocaleString("en-US")}</b>{w("mon.steps")}</span>{x.steps.best && <span><b className="u-num" dir="ltr">{x.steps.best.value.toLocaleString("en-US")}</b>{w("mon.best")}</span>}</div>
    </>
  );
}

/** Where the month began and where it ended, with every reading in between as a dot. */
function WeightPage({ us, x }: { us: Us; x: MonthTale }) {
  const { w, myRole, dir } = us, { from, to, points } = x.weight!, n = x.days.length;
  const all = points.map((p) => p.kg), lo = Math.min(...all), hi = Math.max(...all), rtl = dir === "rtl";
  const X = (i: number) => { const a = 22 + (i / (n - 1)) * 272; return rtl ? 340 - a : a; }, Y = (kg: number) => 60 + (1 - (kg - lo) / Math.max(hi - lo, 0.8)) * 150;
  // The line follows the middle of the readings around it; the dots are what the scale said.
  const line = points.map((p, k) => { const near = points.slice(Math.max(0, k - 1), k + 2); return [X(p.i), Y(near.reduce((a, b) => a + b.kg, 0) / near.length)] as const; });
  const [ex, ey] = line.at(-1)!;
  return (
    <>
      <div className="hh-pair"><span><small>{formatDay(x.days[points[0].i], { day: "numeric", month: "short" })}</small><b className="u-big u-num" dir="ltr">{from.toFixed(1)}</b></span><Icon name={rtl ? "chevronLeft" : "chevronRight"} className="size-8" /><span><small>{formatDay(x.days[points.at(-1)!.i], { day: "numeric", month: "short" })}</small><b className="u-big u-num" dir="ltr">{to.toFixed(1)}</b> {w("kg")}</span></div>
      <div className="hh-hill">
        <svg viewBox="0 0 340 260" aria-hidden>
          <path d={`M${line.map((p) => p.map((v) => v.toFixed(1)).join(" ")).join("L")}L${ex} 260L${line[0][0]} 260Z`} fill="var(--v-weight)" opacity={0.16} />
          <path d={`M${line.map((p) => p.map((v) => v.toFixed(1)).join(" ")).join("L")}`} fill="none" stroke="var(--v-weight)" strokeWidth={10} strokeLinecap="round" strokeLinejoin="round" pathLength={1} className="v-draw" />
          {points.map((p) => <circle key={p.i} cx={X(p.i)} cy={Y(p.kg)} r={4} fill="var(--v-weight)" opacity={0.45} />)}
        </svg>
        <span className="k-me" style={{ left: `${(100 * ex) / 340}%`, top: `${(100 * ey) / 260}%` }}><Bean role={myRole} face="happy" size={84} touch act={{ key: 1, do: "cheer" }} /></span>
      </div>
    </>
  );
}

/** A month at a glance: a dot for each day, as strong as its habits were. */
function Mini({ v }: { v: (number | null)[] }) {
  return <span className="hh-mini" aria-hidden>{v.map((x, i) => <i key={i} style={{ "--v": x === null ? 0 : 0.18 + (0.82 * x) / 100 } as CSSProperties} />)}</span>;
}
/** The way in on Home, in the first days of a new month. Another door may stand here instead when there is nothing to tell. */
export function MonthDoor({ us, instead }: { us: Us; instead: ReactNode }) {
  const got = useMonth(us);
  if (!got) return instead;
  return (
    <button className="m-door hh-door st-paper" data-paper data-card onClick={() => { vibrate("tap"); show({ k: "month" }); }}>
      <span className="u-grow"><h2 className="u-h2">{us.w("mon", { m: monthName(got.start) })}</h2></span><Mini v={got.tale.habits.v} /><Bean role={us.myRole} face="star" size={72} bust />
    </button>
  );
}
export const offersMonth = (today: Day, seen: readonly string[]) => freshMonth(today) && !seen.includes(monthId(monthToTell(today)));

/** The same way in from the health page and the journey, all month long. */
export function MonthTell({ us, start }: { us: Us; start?: Day }) {
  const got = useMonth(us, start);
  if (!got) return null;
  return <button className="u-btn u-btn-soft m-tell" onClick={() => { vibrate("tap"); show({ k: "month", start: got.start }); }}><Icon name="calendar" className="size-6" />{us.w("mon", { m: monthName(got.start) })}</button>;
}
