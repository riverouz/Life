"use client";
import { useMemo } from "react";
import { bedTimes, timeOf } from "@/lib/bedTimes";
import { addDays, formatDay } from "@/lib/dates";
import { useWatchDays } from "@/lib/hooks";
import { clock } from "@/lib/log";
import type { Us } from "../useUs";

const N = 14, W = 340, H = 190, SIDE = 46, PAD = 8;
/** Two weeks of nights hanging from when they began to when they ended, across the usual night. */
export function BedTimes({ us }: { us: Us }) {
  const { w, today, dir } = us;
  const watch = useWatchDays(addDays(today, -N));
  const x = useMemo(() => (watch ? bedTimes(watch, today, N) : null), [watch, today]);
  if (!x) return null;
  const got = x.nights.filter((n) => n !== null);
  if (!got.length) return null;
  const top = Math.floor((Math.min(...got.map((n) => n.from)) - 10) / 60) * 60, end = Math.ceil((Math.max(...got.map((n) => n.to)) + 10) / 60) * 60;
  const span = Math.max(60, end - top);
  const Y = (m: number) => PAD + ((m - top) / span) * (H - 2 * PAD), rtl = dir === "rtl", step = (W - SIDE) / N;
  const X = (i: number) => { const a = SIDE + (i + 0.5) * step; return rtl ? W - a : a; };
  const every = span > 720 ? 180 : 120, hours = Array.from({ length: 20 }, (_, i) => Math.ceil(top / every) * every + i * every).filter((h) => h <= end);
  return (
    <section className="v-box hh-bed st-paper" data-paper><h2 className="u-h2">{w("bed")}</h2>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${w("bed.from")} ${timeOf(x.from)}, ${w("bed.to")} ${timeOf(x.to)}`}>
        <rect x={rtl ? 0 : SIDE - 4} y={Y(x.from)} width={W - SIDE + 4} height={Math.max(4, Y(x.to) - Y(x.from))} rx={14} fill="var(--hue)" opacity={0.16} />
        {hours.map((h) => <text key={h} x={rtl ? W : 0} y={Y(h) + 5} textAnchor="start" className="u-num" direction={rtl ? "rtl" : "ltr"}>{`${((Math.floor(h / 60) % 24) + 24) % 24}:00`}</text>)}
        {x.nights.map((n, i) => n ? <rect key={i} x={X(i) - 6.5} y={Y(n.from)} width={13} height={Math.max(4, Y(n.to) - Y(n.from))} rx={6.500} fill="var(--hue)" opacity={i === N - 1 ? 1 : 0.62} className="v-rise" /> : <circle key={i} cx={X(i)} cy={Y((x.from + x.to) / 2)} r={3} fill="var(--u-ink)" opacity={0.18} />)}
      </svg>
      <p className="p-ends" style={{ paddingInlineStart: `${(100 * SIDE) / W}%` }}><span>{formatDay(addDays(today, 1 - N), { day: "numeric", month: "short" })}</span><span>{w("me.today")}</span></p>
      <div className="hb-nums"><span><b className="u-num" dir="ltr">{timeOf(x.from)}</b><small>{w("bed.from")}</small></span><span><b className="u-num" dir="ltr">{timeOf(x.to)}</b><small>{w("bed.to")}</small></span><span><b className="u-num" dir="ltr">{clock(x.off / 60)}</b><small>{w("bed.off")}</small></span></div>
    </section>
  );
}
