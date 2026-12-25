"use client";
import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import { formatDay, type Day } from "@/lib/dates";
import type { Word } from "@/lib/duo/copy";
import { show } from "@/lib/duo/overlay";
import { vibrate } from "@/lib/haptics";
import { useDoneDays, useHabits } from "@/lib/hooks";
import { openLog } from "@/lib/log";
import { byWeekday, GOOD, LINES, links, RANGES, scaleOf, STAT_IDS, summarize, type Range, type Slot, type StatId } from "@/lib/stats";
import { smooth } from "@/lib/weightTrend";
import { Icon } from "../../Icon";
import { Bean, type Face } from "../Bean";
import { Over } from "../parts";
import type { Us } from "../useUs";
import { Aim, aims } from "./Aim";
import { BedTimes } from "./BedTimes";
import { factorsOf, LOOK, told, useGoals, useSeries } from "./data";
import { Fix } from "./Fix";
import { Lately, Road } from "./Road";
import { factorName } from "./Together";
import { MOOD_FACES } from "./Tiles";
import { Tonight } from "./Tonight";
import { Whys } from "./Whys";

/** Saturday first, as on every calendar here. */
const WEEK = [6, 0, 1, 2, 3, 4, 5].map((n) => ({ n, day: `2026-12-${13 + n}` as Day }));
const UNIT: Partial<Record<StatId, Word>> = { weight: "kg", waist: "cm", heart: "st.bpm", calm: "st.min" };

/** One number and its story: how the week, the month or three months went, against the time before. */
export function Stat({ us, id, close }: { us: Us; id: StatId; close: () => void }) {
  const { w, today, myRole } = us;
  const series = useSeries(today), goals = useGoals(), lists = useHabits(), done = useDoneDays();
  const [range, setRange] = useState<Range>(7);
  const [held, setHeld] = useState<Day | null>(null), [aim, setAim] = useState(false);
  const tabs = useRef<HTMLDivElement>(null);
  useEffect(() => { tabs.current?.querySelector("[aria-selected=true]")?.scrollIntoView({ block: "nearest", inline: "center" }); }, [id, !series || !lists || !done]); // eslint-disable-line react-hooks/exhaustive-deps
  const look = LOOK[id], unit = UNIT[id];
  const right = look.at ? <button className="u-round u-go" aria-label={w("log")} onClick={() => { vibrate("tap"); openLog(look.at); }}><Icon name="plus" className="size-7" /></button> : id === "calm" ? <button className="u-round u-go" aria-label={w("calm.go")} onClick={() => { vibrate("tap"); show({ k: "calm" }); }}><Icon name="wind" className="size-6" /></button> : undefined;
  if (!series || !lists || !done) return <Over title={w(`st.${id}`)} onClose={close} right={right}><span /></Over>;

  const s = series[id], goal = goals[id], sum = summarize(id, s, today, range, goal);
  const pick = held === null ? null : (sum.slots.find((x) => x.to === held && x.value !== null) ?? null), setPick = (x: Slot | null) => setHeld(x?.to ?? null);
  // The scale jumps about from day to day: the line follows the week around each day, and each reading is a dot beside it.
  const calm = id === "weight" && range === 30 && sum.noted >= 5 ? smooth(s) : null;
  const has = STAT_IDS.filter((x) => series[x].size > 0 || x === id);
  const good = GOOD[id], d = sum.delta, flat = d === null || Math.abs(d) < Math.abs(sum.avg ?? 0) * 0.01;
  const mood: Face = !sum.noted ? "look" : flat || !good ? "happy" : d! * good > 0 ? "laugh" : "calm";
  const when = (x: Slot) => (x.from === x.to ? formatDay(x.to, { weekday: "long", day: "numeric", month: "long" }) : `${formatDay(x.from, { day: "numeric", month: "short" })} – ${formatDay(x.to, { day: "numeric", month: "short" })}`);
  const last = [...s.keys()].filter((x) => x <= today).sort().at(-1);
  // What moves slowly is best told by where it stands now; the rest by its usual day.
  const stands = LINES.has(id) && last !== undefined && last >= sum.slots[0].from;
  const first = !stands && sum.avg === null && s.has(today);
  const shown = pick?.value ?? (stands ? s.get(last)! : (sum.avg ?? s.get(today) ?? null));
  const found = links(id, s, factorsOf(series, goals, lists.habits, done), today);
  const week = byWeekday(id, s, today), wk = week.filter((x): x is number => x !== null), top = Math.max(...wk, 0), low = LINES.has(id) ? Math.min(...wk) * 0.98 : 0;
  const facts: { k: string; big: string; small: string }[] = [
    ...(last && !stands && !first ? [{ k: "last", big: told(id, s.get(last)!), small: last === today ? w("me.today") : formatDay(last, { day: "numeric", month: "short" }) }] : []),
    ...(stands && sum.avg !== null ? [{ k: "avg", big: told(id, sum.avg, true), small: w("st.avg") }] : []),
    ...(sum.best ? [{ k: "best", big: told(id, sum.best.value), small: w("st.best") }] : []),
    ...(sum.hit !== null ? [{ k: "hit", big: `${sum.hit}/${sum.noted}`, small: w("st.hit") }] : [{ k: "noted", big: String(sum.noted), small: w("st.noted") }]),
  ];
  return (
    <Over title={w(`st.${id}`)} onClose={close} right={right}>
      <div className="v-page" data-of={id} style={{ "--hue": look.hue } as CSSProperties}>
        <div ref={tabs} className="v-ids no-scrollbar" role="tablist">
          {has.map((x) => <button key={x} role="tab" aria-selected={x === id} aria-label={w(`st.${x}`)} style={{ "--hue": LOOK[x].hue } as CSSProperties} onClick={() => { if (x === id) return; vibrate("tick"); setPick(null); show({ k: "stat", id: x }); }}><Icon name={LOOK[x].icon} className="size-6" /></button>)}
        </div>
        <section className="v-hero">
          <div className="v-say">
            <p className="v-big"><b className="u-num" dir="ltr">{shown === null ? "–" : told(id, shown, pick ? range === 90 : !stands && !first)}</b>{unit && <span>{w(unit)}</span>}</p>
            <p className="v-when">{pick ? when(pick) : !sum.noted ? w("st.none") : first ? w("me.today") : stands ? (last === today ? w("me.today") : formatDay(last, { weekday: "long", day: "numeric", month: "long" })) : w("st.avg")}</p>
            {!pick && d !== null && (flat ? <span className="v-delta">{w("st.same")}</span> : <span className="v-delta" data-good={good ? d * good > 0 : undefined}><Icon name={d > 0 ? "up" : "down"} className="size-5" /><b className="u-num" dir="ltr">{told(id, Math.abs(d), true)}</b> {w("st.before")}</span>)}
          </div>
          <Bean role={myRole} face={id === "mood" && shown ? (MOOD_FACES[Math.round(shown) - 1] ?? mood) : mood} size={92} bust touch act={{ key: `${id}${range}`, do: mood === "laugh" ? "cheer" : "nod" }} />
          <Chart id={id} slots={sum.slots.slice(Math.min(range === 90 ? 7 : 0, Math.max(0, sum.slots.findIndex((x) => x.value !== null))))} goal={goal} today={today} rtl={us.dir === "rtl"} pick={pick} onPick={setPick} calm={calm} />
          {pick && pick.from === pick.to && <Fix us={us} id={id} day={pick.to} onGone={() => setPick(null)} />}
          <div className="v-ranges" role="radiogroup">{RANGES.map((r) => <button key={r} role="radio" aria-checked={r === range} onClick={() => { if (r === range) return; vibrate("tick"); setPick(null); setRange(r); }}>{w(`st.r${r}`)}</button>)}</div>
        </section>
        {facts.length > 0 && <div className="hb-nums">{facts.map((f) => <span key={f.k}><b className="u-num" dir="ltr">{f.big}</b><small>{f.small}</small></span>)}</div>}
        {aims(id) && has.length > 0 && (goal || id === "weight") && <button className="hh-goal" onClick={() => { vibrate("tap"); setAim(true); }}><i><Icon name="flag" className="size-5" /></i><span className="u-grow">{w("aim")}</span>{goal ? <b className="u-num" dir="ltr">{told(id, goal)}</b> : null}<Icon name="pen" className="size-5" /></button>}
        {aim && aims(id) && <Aim us={us} id={id} series={s} onClose={() => setAim(false)} />}
        {id === "weight" && <Road us={us} />}
        {id === "sleep" && <Tonight us={us} />}
        {id === "sleep" && <BedTimes us={us} />}
        {id === "mood" && <Whys us={us} moods={s} />}
        {found.length > 0 && (
          <section className="v-box"><h2 className="u-h2">{w("st.links")}</h2>
            <ul>{found.map((f) => { const n = factorName(us, f.id, goals, lists.habits), gap = f.withAvg - f.without; return <li key={f.id}><i aria-hidden>{n.art}</i><b className="u-grow" dir="auto">{n.name}</b><em className="u-num" dir="ltr">{gap > 0 ? "+" : "−"}{told(id, Math.abs(gap), true)}</em></li>; })}</ul>
          </section>
        )}
        {wk.length > 3 && (!LINES.has(id) || id === "heart") && (
          <section className="v-box v-days"><h2 className="u-h2">{w("st.weekdays")}</h2>
            <div>{WEEK.map(({ n, day }) => { const v = week[n]; return <span key={n} data-top={v !== null && v === top || undefined}><small className="u-num" dir="ltr">{v === null ? "" : id === "steps" ? `${(v / 1000).toFixed(1)}k` : told(id, v, true)}</small><span><i style={{ "--v": v === null ? 0 : Math.max(0.06, (v - low) / Math.max(top - low, 1e-6)) } as CSSProperties} /></span><b>{formatDay(day, { weekday: "narrow" })}</b></span>; })}</div>
          </section>
        )}
        {stands && <Lately us={us} id={id} days={s} />}
      </div>
    </Over>
  );
}

const W = 340, H = 176, FOOT = 4, HEAD = 14;
/** Bars or a line, with the goal across. A finger on it reads one day; the page still scrolls. */
function Chart({ id, slots, goal, today, rtl, pick, onPick, calm }: { id: StatId; slots: Slot[]; goal?: number; today: Day; rtl: boolean; pick: Slot | null; onPick: (s: Slot | null) => void; /** A steadier line than the readings themselves. */ calm: ReadonlyMap<Day, number> | null }) {
  const vals = slots.flatMap((s) => (s.value === null ? [] : [s.value]));
  const line = LINES.has(id), near = goal !== undefined && (!line || (vals.length > 0 && Math.abs(goal - vals.at(-1)!) < (Math.max(...vals) - Math.min(...vals)) * 2 + 1.5));
  const { lo, hi } = scaleOf(id, vals, near ? goal : null);
  const step = W / slots.length, wide = Math.min(34, step * 0.7);
  // Time runs the way the page reads.
  const X = (i: number) => { const x = (i + 0.5) * step; return rtl ? W - x : x; };
  const Y = (v: number) => H - FOOT - ((v - lo) / Math.max(hi - lo, 1e-6)) * (H - FOOT - HEAD);
  const at = useRef<number>(-1);
  // The day under the finger when it came down on the one already held: lifting it there lets go of it again.
  const again = useRef(false);
  const read = (e: PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect(), x = ((e.clientX - r.left) / r.width) * W;
    let best = -1;
    slots.forEach((s, i) => { if (s.value !== null && (best < 0 || Math.abs(X(i) - x) < Math.abs(X(best) - x))) best = i; });
    if (best < 0 || best === at.current) return;
    if (at.current >= 0) again.current = false;
    at.current = best;
    vibrate("tick");
    onPick(slots[best]);
  };
  const down = (e: PointerEvent<SVGSVGElement>) => { const was = pick?.to; again.current = true; read(e); again.current = at.current >= 0 && slots[at.current].to === was; };
  // A day stays held, so there is time to read it and to put it right. A scroll, or a week's bar, lets go.
  const end = (e: PointerEvent<SVGSVGElement>) => { if (at.current < 0) return; const s = slots[at.current]; at.current = -1; if (e.type === "pointercancel" || again.current || s.from !== s.to) onPick(null); };
  const pts = slots.flatMap((s, i) => (s.value === null ? [] : [[X(i), Y(calm?.get(s.to) ?? s.value)] as const]));
  const path = pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join("");
  const ends = slots.length === 7 && slots[0].from === slots[0].to ? null : [slots[0].from, today];
  return (
    <div className="v-chart">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-hidden data-no-pull onPointerDown={down} onPointerMove={(e) => (e.pointerType === "mouse" ? e.buttons : true) && at.current >= 0 && read(e)} onPointerUp={end} onPointerCancel={end} onPointerLeave={end}>
        {line ? (
          <g key={slots.length + id}>
            {pts.length > 1 && <path d={`${path}L${pts.at(-1)![0]} ${H}L${pts[0][0]} ${H}Z`} fill="var(--hue)" opacity={0.14} className="v-rise" />}
            <path d={path} fill="none" stroke="var(--hue)" strokeWidth={slots.length > 14 ? 5 : 7} strokeLinecap="round" strokeLinejoin="round" pathLength={1} className="v-draw" />
            {calm && slots.map((s, i) => s.value !== null && <circle key={s.to} cx={X(i)} cy={Y(s.value)} r={4} fill="var(--hue)" opacity={0.42} />)}
            {slots.length <= 13 && pts.map(([x, y], i) => <circle key={i} cx={x} cy={y} r={6} fill="var(--v-paper)" stroke="var(--hue)" strokeWidth={4} className="u-pop" style={{ transformBox: "fill-box", transformOrigin: "center" }} />)}
          </g>
        ) : slots.map((s, i) => {
          const h = s.value === null ? 5 : Math.max(8, H - FOOT - Y(s.value)), full = !near || (s.value ?? 0) >= goal!, on = pick?.to === s.to;
          return <rect key={`${id}${slots.length}${s.to}`} x={X(i) - wide / 2} y={H - FOOT - h} width={wide} height={h} rx={Math.min(wide / 2, 10)} className="v-col" style={{ animationDelay: `${Math.min(i * 14, 260)}ms` }} fill={s.value === null ? "var(--p-off)" : "var(--hue)"} opacity={s.value === null ? 1 : pick ? (on ? 1 : 0.3) : full || GOOD[id] < 0 ? 1 : 0.45} />;
        })}
        {near && vals.length > 0 && <line x1={0} x2={W} y1={Y(goal!)} y2={Y(goal!)} stroke="var(--u-ink)" strokeWidth={2.5} strokeDasharray="1 8" strokeLinecap="round" opacity={0.45} />}
        {line && pick?.value != null && <circle cx={X(slots.findIndex((x) => x.to === pick.to))} cy={Y(pick.value)} r={9} fill="var(--v-paper)" stroke="var(--hue)" strokeWidth={5} />}
      </svg>
      {near && vals.length > 0 && <b className="v-goal u-num" dir="ltr" data-under={Y(goal!) < 34 || undefined} style={{ top: `${(100 * Y(goal!)) / H}%` }}>{told(id, goal!)}</b>}
      {ends ? <p className="p-ends"><span>{formatDay(ends[0], { day: "numeric", month: "short" })}</span><span>{formatDay(ends[1], { day: "numeric", month: "short" })}</span></p>
        : <p className="v-letters" aria-hidden>{slots.map((s) => <span key={s.to} data-today={s.to === today || undefined}>{formatDay(s.to, { weekday: "narrow" })}</span>)}</p>}
    </div>
  );
}
