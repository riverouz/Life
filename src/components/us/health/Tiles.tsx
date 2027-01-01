"use client";
import { useRef, type CSSProperties, type ReactNode } from "react";
import { addDays, formatDay, type Day } from "@/lib/dates";
import { show } from "@/lib/duo/overlay";
import type { Role } from "@/lib/duo/types";
import { useWatchDays } from "@/lib/hooks";
import { openLog } from "@/lib/log";
import { nightsOf } from "@/lib/nights";
import { LINES, STAT_IDS, summarize, type StatId } from "@/lib/stats";
import { useSeen } from "@/lib/useSeen";
import { Icon } from "../../Icon";
import { vibrate } from "../../ui";
import { Bean, BeanShape, type Face } from "../Bean";
import { Moon } from "../night/art";
import type { Us } from "../useUs";
import { TableCard } from "../food/Table";
import { LOOK, told, useGoals } from "./data";

export const MOOD_FACES: Face[] = ["cry", "sad", "calm", "happy", "love"];
type Series = Record<StatId, Map<Day, number>>;
/** What rides along on a bigger card instead of having one of its own. */
const RIDES: Partial<Record<StatId, StatId>> = { deep: "sleep", waist: "weight", fat: "weight", energy: "mood", oxygen: "heart" };
const WIDE: readonly StatId[] = ["sleep", "weight", "mood"];

/** The body, each number in a shape of its own: nights as they lay, the weight as a slope, moods as faces. A tap opens its page. */
export function Tiles({ us, series, skip }: { us: Us; series: Series; /** What the rings above already tell. */ skip: readonly StatId[] }) {
  const { w, today } = us;
  const month = addDays(today, -30);
  const has = (id: StatId) => [...series[id].keys()].some((d) => d > month && d <= today);
  const carried = (id: StatId) => { const on = RIDES[id]; return !!on && (WIDE.includes(on) || has(on)); };
  const small = STAT_IDS.filter((id) => id !== "habits" && !WIDE.includes(id) && !skip.includes(id) && !carried(id) && (id === "calm" || has(id)));
  const rides = (on: StatId) => STAT_IDS.filter((id) => RIDES[id] === on && has(id));
  return (
    <section className="v-sec">
      <header><h2 className="u-h">{w("st.body")}</h2></header>
      <div className="lk-body">
        <Night us={us} series={series} rides={rides("sleep")} />
        <Weight us={us} series={series} rides={rides("weight")} />
        <Moods us={us} series={series} rides={rides("mood")} />
        <TableCard us={us} />
        {small.map((id) => <Small key={id} us={us} id={id} series={series} rides={rides(id)} />)}
      </div>
    </section>
  );
}

/** Today's number, or the last one there was. */
function lastOf(s: Map<Day, number>, today: Day): { v: number; day: Day } | null {
  const now = s.get(today);
  if (now !== undefined) return { v: now, day: today };
  const day = [...s.keys()].filter((d) => d <= today).sort().at(-1);
  return day ? { v: s.get(day)!, day } : null;
}

/** A card with one place to tap for the number itself, and small ones on top of it for what rides along. */
function Card({ us, id, series, rides, className, children, side }: { us: Us; id: StatId; series: Series; rides: readonly StatId[]; className: string; /** Beside the number. */ side?: ReactNode; children?: ReactNode }) {
  const { w, today } = us;
  const box = useRef<HTMLDivElement>(null), seen = useSeen(box), last = lastOf(series[id], today);
  const open = (x: StatId) => { vibrate("tap"); if (series[x].size) show({ k: "stat", id: x }); else if (x === "calm") show({ k: "calm" }); else openLog(LOOK[x].at ?? null); };
  const wide = WIDE.includes(id);
  const extra = rides.map((x) => { const r = lastOf(series[x], today); return r && <button key={x} type="button" className="lk-ride" aria-label={`${w(`st.${x}`)}: ${told(x, r.v)}`} onClick={() => open(x)}>{wide ? <span>{w(`st.${x}`)}</span> : <Icon name={LOOK[x].icon} className="size-5" />}<b className="u-num" dir="ltr">{x === "energy" ? `${r.v}/5` : told(x, r.v)}</b></button>; });
  return (
    <div ref={box} data-card data-paper data-seen={seen || undefined} className={`lk-card st-paper ${className}`} style={{ "--hue": LOOK[id].hue } as CSSProperties}>
      <button type="button" className="lk-cover" aria-label={`${w(`st.${id}`)}${last ? `: ${told(id, last.v)}` : ""}`} onClick={() => open(id)} />
      <div className="lk-head">
        <span className="v-name"><i><Icon name={LOOK[id].icon} className="size-5" /></i>{w(`st.${id}`)}</span>
        {wide && extra}
      </div>
      {last ? <>{wide ? side : <div className="lk-row">{side}{extra}</div>}{children}</> : <span className="v-plus"><Icon name="plus" className="size-7" /></span>}
    </div>
  );
}
const Value = ({ id, v, old, unit }: { id: StatId; v: number; old: boolean; unit?: string }) => <p className="lk-val" data-old={old || undefined}><b className="u-num" dir="ltr">{told(id, v)}</b>{unit && <span>{unit}</span>}</p>;
const week = (today: Day) => Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));
const Letters = ({ today }: { today: Day }) => <p className="v-letters" aria-hidden>{week(today).map((d) => <span key={d} data-today={d === today || undefined}>{formatDay(d, { weekday: "narrow" })}</span>)}</p>;

/** Seven nights as they lay on the clock, from falling asleep to waking. With no watch to say when, only how long. */
function Night({ us, series, rides }: { us: Us; series: Series; rides: readonly StatId[] }) {
  const { today } = us, days = week(today);
  const watch = useWatchDays(days[0]);
  const last = lastOf(series.sleep, today);
  const n = nightsOf(days, series.sleep, new Map([...(watch ?? [])].flatMap(([d, x]) => (x.wake ? [[d, x.wake] as const] : []))));
  return (
    <Card us={us} id="sleep" series={series} rides={rides} className="lk-wide lk-night" side={last && <Value id="sleep" v={last.v} old={last.day !== today} />}>
      <svg className="lk-moon" viewBox="0 0 96 64" aria-hidden><Moon x={62} y={30} r={22} /><circle cx={20} cy={16} r={2.5} fill="#fff1c2" /><circle cx={8} cy={40} r={2} fill="#fff1c2" /><circle cx={30} cy={48} r={2} fill="#fff1c2" /></svg>
      <div className="lk-nights" aria-hidden>
        {n.marks.map((m) => <span key={m.label} className="lk-hour" style={{ top: `${100 * m.at}%` }}><small className="u-num"><bdi dir="ltr">{m.label}</bdi></small></span>)}
        {n.bars.map((b, i) => <span key={days[i]} className="lk-lie">{b && <i style={{ top: `${100 * b.from}%`, height: `${100 * (b.to - b.from)}%`, "--i": i } as CSSProperties} data-now={i === 6 || undefined} />}</span>)}
      </div>
      <Letters today={today} />
    </Card>
  );
}

const WW = 340, WH = 92;
/** A month of weigh-ins as one slope, down to the edge of the card. */
function Weight({ us, series, rides }: { us: Us; series: Series; rides: readonly StatId[] }) {
  const { today, w, dir } = us, goal = useGoals().weight, last = lastOf(series.weight, today);
  const from = addDays(today, -29), pts = [...series.weight].filter(([d, v]) => d >= from && d <= today && Number.isFinite(v) && v > 0).sort((a, b) => a[0].localeCompare(b[0]));
  const hi = pts.length ? Math.max(...pts.map((p) => p[1])) : 0, lo = pts.length ? Math.min(...pts.map((p) => p[1])) : 0;
  const t0 = Date.parse(pts[0]?.[0] ?? today), span = Math.max(1, Date.parse(today) - t0);
  const xy = pts.length > 1 && Number.isFinite(t0) ? pts.map(([d, v]) => { const x = ((Date.parse(d) - t0) / span) * (WW - 18); return [dir === "rtl" ? WW - x : x, 12 + ((hi - v) / Math.max(hi - lo, 0.6)) * (WH - 40)] as const; }) : [];
  // Half way between two weigh-ins is where one curve hands over to the next, so the line has no corners.
  const line = xy.map(([x, y], i) => { if (!i) return `M${x.toFixed(1)} ${y.toFixed(1)}`; const [px, py] = xy[i - 1], mx = (px + x) / 2; return `C${mx.toFixed(1)} ${py.toFixed(1)} ${mx.toFixed(1)} ${y.toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)}`; }).join("");
  const end = xy.at(-1), left = last && goal ? last.v - goal : 0;
  return (
    <Card us={us} id="weight" series={series} rides={rides} className="lk-wide lk-weight" side={last && <Value id="weight" v={last.v} old={last.day !== today} unit={w("kg")} />}>
      {left > 0.05 && <p className="lk-togo"><b className="u-num" dir="ltr">{left.toFixed(1)}</b> {w("kg")} {w("st.togo")}</p>}
      {xy.length > 1 && end && (
        <svg className="lk-slope" viewBox={`0 0 ${WW} ${WH}`} aria-hidden>
          <path d={`${line}V${WH}H${xy[0][0].toFixed(1)}Z`} className="lk-under" /><path d={line} pathLength={1} className="lk-line" /><circle cx={end[0]} cy={end[1]} r={8} className="lk-end" />
        </svg>
      )}
    </Card>
  );
}

const Mug = ({ role, face }: { role: Role; face: Face }) => <svg viewBox="-54 -152 108 124" aria-hidden><BeanShape role={role} face={face} legs={false} /></svg>;
/** The week in faces. A good day stands higher; today's one is alive. */
function Moods({ us, series, rides }: { us: Us; series: Series; rides: readonly StatId[] }) {
  const { today, myRole } = us;
  return (
    <Card us={us} id="mood" series={series} rides={rides} className="lk-wide lk-mood">
      <div className="lk-faces" aria-hidden>
        {week(today).map((d, i) => {
          const v = series.mood.get(d), face = v ? (MOOD_FACES[Math.round(v) - 1] ?? "calm") : null;
          return <span key={d} style={{ "--m": v ? (v - 1) / 4 : 0, "--i": i } as CSSProperties} data-now={d === today || undefined}>{face ? <i>{d === today ? <Bean role={myRole} face={face} size={40} bust /> : <Mug role={myRole} face={face} />}</i> : <em />}</span>;
        })}
      </div>
      <Letters today={today} />
    </Card>
  );
}

/** Half as wide: a heart that beats at its own pace, the cups of the day, or the last seven days as bars. */
function Small({ us, id, series, rides }: { us: Us; id: StatId; series: Series; rides: readonly StatId[] }) {
  const { today, w } = us, goals = useGoals(), last = lastOf(series[id], today);
  const cups = id === "drinks" ? (series.drinks.get(today) ?? 0) : 0;
  const bpm = last && Number.isFinite(last.v) && last.v >= 30 && last.v <= 220 ? last.v : 70;
  return (
    <Card us={us} id={id} series={series} rides={rides} className={`lk-small lk-${id}`} side={last && <Value id={id} v={id === "drinks" ? cups : last.v} old={id !== "drinks" && last.day !== today} unit={id === "heart" ? w("st.bpm") : id === "calm" ? w("st.min") : undefined} />}>
      {id === "heart" && last ? (
        <svg className="lk-pulse" viewBox="0 0 150 56" aria-hidden style={{ "--beat": `${(60 / bpm).toFixed(2)}s` } as CSSProperties}>
          <path d="M2 32H42l7-9 8 26 10-44 8 34 6-7H104" pathLength={1} /><path className="lk-heart" d="M128 45c-12-8-17-14-17-21a9 9 0 0 1 17-4.500 9 9 0 0 1 17 4.500c0 7-5 13-17 21Z" />
        </svg>
      ) : id === "drinks" ? (
        <span className="lk-cups" aria-hidden>{Array.from({ length: Math.max(3, Math.min(6, cups)) }, (_, i) => <svg key={i} viewBox="0 0 30 26" data-on={i < cups || undefined} style={{ "--i": i } as CSSProperties}><path d="M3 5h18v9a7 7 0 0 1-7 7h-4a7 7 0 0 1-7-7Z" /><path d="M21 8h2.500a3.500 3.500 0 0 1 0 7H21" fill="none" strokeWidth={2.5} /></svg>)}</span>
      ) : <Spark id={id} values={summarize(id, series[id], today, 7, goals[id]).slots.map((x) => x.value)} goal={goals[id]} rtl={us.dir === "rtl"} />}
    </Card>
  );
}

/** Seven days, very small. */
function Spark({ id, values, goal, rtl }: { id: StatId; values: (number | null)[]; goal?: number; rtl?: boolean }) {
  const got = values.filter((x): x is number => x !== null);
  if (!got.length) return null;
  const hi = Math.max(...got, LINES.has(id) ? -Infinity : (goal ?? 0)), lo = LINES.has(id) ? Math.min(...got) : 0;
  const y = (v: number) => 26 - ((v - lo) / Math.max(hi - lo, 1e-6)) * 22;
  const slot = (i: number) => (rtl ? values.length - 1 - i : i);
  if (LINES.has(id)) {
    const pts = values.flatMap((v, i) => (v === null ? [] : [[4 + slot(i) * 12, y(v)] as const]));
    return (
      <svg viewBox="0 0 80 30" className="v-spark" aria-hidden>
        <path d={pts.map(([x, b], i) => `${i ? "L" : "M"}${x} ${b.toFixed(1)}`).join("")} fill="none" stroke="var(--hue)" strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" />
        <circle cx={pts.at(-1)![0]} cy={pts.at(-1)![1]} r={4} fill="var(--u-paper)" stroke="var(--hue)" strokeWidth={3} />
      </svg>
    );
  }
  return <svg viewBox="0 0 80 30" className="v-spark" aria-hidden>{values.map((v, i) => { const h = v === null ? 3 : Math.max(4, 30 - y(v)); return <rect key={i} x={slot(i) * 11.6} y={30 - h} width={8.4} height={h} rx={4.2} fill={v === null ? "var(--p-off)" : "var(--hue)"} opacity={v !== null && i < 6 ? 0.45 : 1} />; })}</svg>;
}
