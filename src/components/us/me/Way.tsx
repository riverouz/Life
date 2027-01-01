"use client";
import { useEffect, useRef } from "react";
import { daysBetween, formatDay, type Day } from "@/lib/dates";
import { holdStill } from "@/lib/feel";
import { FLIGHT_H as H, FLIGHT_W as W, flightPath, flightPoint, flightProgress } from "@/lib/flight";
import { milestoneMarks } from "@/lib/journey";
import { useSeen } from "@/lib/useSeen";
import { Bean } from "../Bean";
import { useUs } from "../useUs";

/** The days from the start to the wedding as one road over the hills. The two walk it together, and are as far along as today is. */
export function Way({ start, wedding, today }: { start: Day; wedding: Day; today: Day }) {
  const { w, dir, myRole, theirRole, them } = useUs();
  const box = useRef<HTMLElement>(null), pair = useRef<HTMLSpanElement>(null), seen = useSeen(box);
  const span = daysBetween(start, wedding), gone = daysBetween(start, today), p = flightProgress(gone, span), rtl = dir === "rtl";
  const at = (q: number) => { const { x, y } = flightPoint(q); return { x: rtl ? W - x : x, y }; };
  const here = at(p), end = at(1);
  useEffect(() => {
    const el = pair.current;
    if (!seen || !el || holdStill() || typeof el.animate !== "function") return;
    // They come the last stretch on foot, along the bends of the road.
    const from = Math.max(0, p - 0.22), k = (el.parentElement?.clientWidth ?? W) / W, there = flightPoint(p);
    const steps = Array.from({ length: 13 }, (_, i) => { const pt = flightPoint(from + ((p - from) * i) / 12), x = (pt.x - there.x) * k * (rtl ? -1 : 1), y = (pt.y - there.y) * k; return { transform: `translate(${x.toFixed(1)}px, ${(y - (i % 2 ? 4 : 0)).toFixed(1)}px)` }; });
    const run = el.animate(steps, { duration: 1000, easing: "cubic-bezier(0.3, 0.6, 0.4, 1)" });
    return () => run.cancel();
  }, [seen, p, rtl]);
  if (span <= 0) return null;
  const marks = milestoneMarks(start, wedding).filter(({ pct }) => pct > 4 && pct < 90);
  const day = Math.min(span, Math.max(1, gone + 1));
  return (
    <section ref={box} className="u lk-way st-paper" data-paper data-seen={seen || undefined} aria-label={`${w("way")}: ${w("way.day", { d: day, total: span })}`}>
      <header><b className="u-big u-num" dir="ltr">{Math.round(p * 100)}%</b><span className="lk-ride u-num">{w("way.day", { d: day, total: span })}</span></header>
      <div className="lk-land" dir="ltr">
        <svg viewBox={`0 0 ${W} ${H + 26}`} aria-hidden>
          <path d={`M0 78Q90 30 170 62T${W} 40V190H0Z`} fill="var(--u-grass-2)" /><path d={`M0 132Q110 70 210 96T${W} 62V190H0Z`} fill="var(--u-grass)" />
          <g transform={rtl ? `translate(${W} 0) scale(-1 1)` : undefined} fill="none" strokeLinecap="round" strokeLinejoin="round">
            <path d={flightPath(0, 1)} stroke="var(--u-paper)" strokeWidth={17} opacity={0.75} />
            <path d={flightPath(p, 1)} stroke="var(--u-ink)" strokeWidth={3} strokeDasharray="1 9" opacity={0.35} />
            {p > 0 && <path d={flightPath(0, p)} stroke="var(--p-mine)" strokeWidth={9} pathLength={1} className="lk-walked" />}
          </g>
          {marks.map(({ m, pct }) => { const s = at(pct / 100), past = pct / 100 <= p; return <g key={m} transform={`translate(${s.x.toFixed(1)} ${(s.y - 6).toFixed(1)})`}><path d="M0 0V-31" stroke="var(--u-ink)" strokeWidth={2.500} strokeLinecap="round" /><path d="M0-31h27l-5 7.500 5 7.500H0Z" fill={past ? "#ffc531" : "var(--u-paper)"} /><text x={11} y={-19.500} textAnchor="middle">{m}</text></g>; })}
          <g transform={`translate(${end.x.toFixed(1)} ${(end.y + 4).toFixed(1)})`}><path d="M-17 2V-24a17 17 0 0 1 34 0V2" fill="none" stroke="var(--u-cloud)" strokeWidth={6} strokeLinecap="round" /><circle cx={-16} cy={-30} r={5.500} fill="#ff8a6b" /><circle cx={-5} cy={-40} r={6} fill="#ffb8a4" /><circle cx={8} cy={-39} r={5.500} fill="#ff8a6b" /><circle cx={17} cy={-28} r={5} fill="#ffb8a4" /></g>
        </svg>
        <span ref={pair} className="lk-walkers" style={{ left: `${(100 * here.x) / W}%`, top: `${(100 * (here.y + 5)) / (H + 26)}%` }}>
          {them && <Bean role={theirRole} face="happy" size={46} act={seen ? { key: "in", do: "hop" } : undefined} />}<Bean role={myRole} face="laugh" size={46} act={seen ? { key: "in", do: "cheer" } : undefined} />
        </span>
      </div>
      <p className="lk-ends"><span>{formatDay(start, { day: "numeric", month: "long" })}</span><b>{formatDay(wedding, { day: "numeric", month: "long" })}</b></p>
    </section>
  );
}
