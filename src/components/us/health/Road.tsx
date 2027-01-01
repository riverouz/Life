"use client";
import { useMemo } from "react";
import { addDays, formatDay, type Day } from "@/lib/dates";
import { useSettings, useWeights } from "@/lib/hooks";
import { vibrate } from "@/lib/haptics";
import { t } from "@/lib/i18n";
import { openLog } from "@/lib/log";
import { GOOD, type StatId } from "@/lib/stats";
import { plateau, projectWeight, withAverage } from "@/lib/weightTrend";
import { Icon } from "../../Icon";
import { Bean } from "../Bean";
import type { Us } from "../useUs";
import { LOOK, told } from "./data";

/** A road down from the starting weight to the one for the wedding, with my pea as far along as I am. */
export function Road({ us }: { us: Us }) {
  const { w, lang, today, wedding, myRole } = us;
  const settings = useSettings(), weights = useWeights();
  const pts = useMemo(() => withAverage(weights ?? []), [weights]);
  const now = weights?.at(-1)?.weightKg, goal = settings?.goalWeightKg ?? null;
  if (!settings || now === undefined || goal === null || !wedding) return null;
  const from = Math.max(settings.startWeightKg, weights![0].weightKg);
  if (from - goal < 0.5) return null;
  const v = Math.min(1, Math.max(0, (from - now) / (from - goal))), left = Math.max(0, now - goal);
  const ahead = projectWeight(pts, today, wedding, goal), flat = left > 0 ? plateau(pts, today, goal, 10) : null;
  // The road is one curve; a point on it is found the way a pen draws it.
  const P = [[24, 30], [120, 24], [180, 104], [316, 104]] as const, rtl = us.dir === "rtl";
  const at = (u: number, k: 0 | 1) => (1 - u) ** 3 * P[0][k] + 3 * (1 - u) ** 2 * u * P[1][k] + 3 * (1 - u) * u * u * P[2][k] + u ** 3 * P[3][k];
  const X = (x: number) => (rtl ? 340 - x : x), d = `M${X(24)} 30C${X(120)} 24 ${X(180)} 104 ${X(316)} 104`;
  const x = X(at(v, 0)), y = at(v, 1);
  return (
    <section className="v-box k-road st-paper" data-paper>
      <header><h2 className="u-h2">{w("st.road")}</h2>{left > 0 ? <p><b className="u-num" dir="ltr">{left.toFixed(1)}</b> {w("kg")} {w("st.togo")}<span className="u-num u-quiet" dir="ltr"> · {Math.round(v * 100)}%</span></p> : <p><b>{w("st.there")}</b></p>}</header>
      <div className="k-way">
        <svg viewBox="0 0 340 128" aria-hidden>
          <path d={d} fill="none" stroke="var(--u-paper)" strokeWidth={20} strokeLinecap="round" />
          <path d={d} fill="none" stroke="var(--hue)" strokeWidth={20} strokeLinecap="round" pathLength={100} strokeDasharray={`${Math.max(0.1, v * 100)} 200`} />
          <g transform={`translate(${X(316)} 104)`}><circle r={18} fill="#ff8a6b" /><path d="M0 9c-6-4.500-9-7-9-11a4.500 4.500 0 0 1 9-2.200 4.500 4.500 0 0 1 9 2.200c0 4-3 6.500-9 11Z" fill="#fff" /></g>
        </svg>
        <span className="k-me" style={{ left: `${(100 * x) / 340}%`, top: `${(100 * y) / 128}%` }}><Bean role={myRole} face={left ? (v > 0.5 ? "laugh" : "happy") : "star"} size={62} touch act={{ key: 1, do: left ? "cheer" : ["party", "dance"] }} /></span>
      </div>
      <div className="k-ends"><span><b className="u-num" dir="ltr">{from.toFixed(1)}</b><small>{formatDay(weights![0].day, { day: "numeric", month: "short" })}</small></span><span><b className="u-num" dir="ltr">{goal.toFixed(1)}</b><small>{formatDay(wedding, { day: "numeric", month: "short" })}</small></span></div>
      {left > 0 && ahead ? <p className="k-pace"><Icon name="trend" className="size-6" />{w("st.pace", { n: ahead.projected.toFixed(1) })}</p>
        : flat ? <p className="k-pace"><Icon name="scale" className="size-6" />{t(lang, "plat.note", { n: flat.days })}</p> : null}
    </section>
  );
}

/** The last few readings, newest first, each against the one before it. */
export function Lately({ us, id, days }: { us: Us; id: StatId; days: ReadonlyMap<Day, number> }) {
  const all = [...days].filter(([d]) => d <= us.today).sort((a, b) => b[0].localeCompare(a[0])).slice(0, 6), good = GOOD[id];
  if (all.length < 2) return null;
  return (
    <section className="v-box k-late st-paper" data-paper><h2 className="u-h2">{us.w("st.recent")}</h2>
      <ul>{all.slice(0, 5).map(([d, v], i) => { const was = all[i + 1]?.[1], by = was === undefined ? 0 : v - was, still = was === undefined || told(id, Math.abs(by)) === told(id, 0); return (
        <li key={d}><button type="button" data-paper className="hh-late" disabled={!LOOK[id].at} onClick={() => { vibrate("tap"); openLog(LOOK[id].at!, d); }}><span className="u-grow">{d === us.today ? us.w("me.today") : formatDay(d, d > addDays(us.today, -7) ? { weekday: "long" } : { day: "numeric", month: "long" })}</span>{!still && <em className="u-num" dir="ltr" data-good={good ? by * good > 0 : undefined}>{by > 0 ? "+" : "−"}{told(id, Math.abs(by))}</em>}<b className="u-num" dir="ltr">{told(id, v)}</b>{LOOK[id].at && <Icon name="pen" className="size-4" />}</button></li>); })}</ul>
    </section>
  );
}
