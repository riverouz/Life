"use client";
import { useState, type PointerEvent } from "react";
import { formatDay, type Day } from "@/lib/dates";
import { vibrate } from "@/lib/haptics";
import type { Key } from "@/lib/i18n";
import { openLog } from "@/lib/log";
import { journeyX, type Pace, type Verdict } from "@/lib/pace";
import { useI18n } from "@/lib/useI18n";
import type { Point } from "@/lib/weightTrend";
import { Bean, type Face } from "../Bean";
import { useUs } from "../useUs";

const FACE: Record<Verdict, Face> = { ahead: "laugh", on: "happy", close: "calm", behind: "grit", early: "look" };
const W = 340, H = 168, TOP = 62, FOOT = 26;

/** The weight as a road to the wedding: walked so far, where it leads, and me standing on it today. Touch it to read a day. */
export function Road({ pace, points, startKg, start, wedding }: { pace: Pace; points: Point[]; startKg: number; start: Day; wedding: Day }) {
  const { t, lang } = useI18n();
  const { myRole, dir, w } = useUs();
  const [pick, setPick] = useState<Point | null>(null);
  const g = pace.weight;
  const seen = points.filter((p) => p.day >= start);
  const last = seen.at(-1);
  if (!g || !last) return (
    <section className="p-road p-empty u-mist st-paper" data-paper>
      <Bean role={myRole} face="look" size={96} bust />
      <p className="u-h2">{t("wt.none")}</p>
      <button type="button" className="st-chip-btn" data-paper onClick={() => { vibrate("tap"); openLog("weight"); }}>
        {lang === "ar" ? "+ سجل الوزن" : "+ Weigh in"}
      </button>
    </section>
  );
  const end = g.projectedKg ?? g.goalKg;
  const kgs = [startKg, g.goalKg, end, ...seen.map((p) => p.avg)];
  const hi = Math.max(...kgs), lo = Math.min(...kgs);
  // Time runs the way the page reads.
  const X = (d: Day) => { const x = 22 + journeyX(d, start, wedding) * (W - 52); return dir === "rtl" ? W - x : x; };
  const Y = (kg: number) => TOP + ((hi - kg) / Math.max(0.5, hi - lo)) * (H - TOP - FOOT);
  const line = seen.map((p, i) => `${i ? "L" : "M"}${X(p.day).toFixed(1)} ${Y(p.avg).toFixed(1)}`).join("");
  const at = [X(last.day), Y(last.avg)], goal = [X(wedding), Y(g.goalKg)];
  const read = (e: PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    if (r.width <= 0) return;
    const x = ((e.clientX - r.left) / r.width) * W;
    setPick(seen.reduce((a, b) => (Math.abs(X(b.day) - x) < Math.abs(X(a.day) - x) ? b : a)));
  };
  const stepPick = (delta: number) => {
    if (!seen.length) return;
    const cur = pick ? seen.findIndex((p) => p.day === pick.day) : seen.length - 1;
    const next = Math.max(0, Math.min(seen.length - 1, (cur < 0 ? seen.length - 1 : cur) + delta));
    vibrate("tick");
    setPick(seen[next]);
  };
  const shown = pick ?? last;
  return (
    <section className={`u p-road st-paper ${myRole === "bride" ? "u-sun" : "u-blue"}`} data-paper aria-label={t("pace.title")}>
      <h2 className="u-h">{t(`pace.v.${pace.verdict}` as Key)}</h2>
      <p className="p-now"><b className="u-big u-num">{shown.avg.toFixed(1)}</b><span>{w("kg")}</span>{pick && <em>{formatDay(pick.day, { day: "numeric", month: "long" })}</em>}</p>
      <div className="p-draw">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          role="img"
          tabIndex={0}
          aria-label={`${startKg.toFixed(1)}, ${last.avg.toFixed(1)}, ${g.goalKg.toFixed(1)}`}
          onPointerDown={read}
          onPointerMove={(e) => (e.pointerType === "mouse" || e.buttons) && read(e)}
          onPointerLeave={() => setPick(null)}
          onPointerUp={() => setPick(null)}
          onPointerCancel={() => setPick(null)}
          onBlur={() => setPick(null)}
          onKeyDown={(e) => {
            if (e.key === "Escape") { setPick(null); return; }
            if (e.key === "Home") { e.preventDefault(); vibrate("tick"); setPick(seen[0] ?? null); return; }
            if (e.key === "End") { e.preventDefault(); vibrate("tick"); setPick(seen.at(-1) ?? null); return; }
            if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
              e.preventDefault();
              stepPick((e.key === "ArrowRight" ? 1 : -1) * (dir === "rtl" ? -1 : 1));
            }
          }}
        >
          <path d={`M${at[0]} ${at[1]}L${X(wedding)} ${Y(end)}`} stroke="var(--p-mine)" strokeWidth={6} strokeLinecap="round" strokeDasharray="1 14" fill="none" opacity={0.75} />
          <path d={line} stroke="var(--p-mine)" strokeWidth={9} strokeLinecap="round" strokeLinejoin="round" fill="none" />
          <g transform={`translate(${goal[0]} ${goal[1]})`}><path d="M-13 13V-7a13 13 0 0 1 26 0V13" fill="none" stroke="#fff" strokeWidth={6} strokeLinecap="round" /><circle cx={-12} cy={-13} r={4.500} fill="#ff8a6b" /><circle cx={-2} cy={-20} r={5} fill="#ffb8a4" /><circle cx={9} cy={-16} r={4.500} fill="#ff8a6b" /></g>
          {pick && <circle cx={X(pick.day)} cy={Y(pick.avg)} r={9} fill="var(--u-paper)" stroke="var(--p-mine)" strokeWidth={5} />}
        </svg>
        <span className="p-me" style={{ left: `${(100 * at[0]) / W}%`, top: `${(100 * at[1]) / H}%` }}><Bean role={myRole} face={FACE[pace.verdict]} size={58} bust /></span>
      </div>
      <div className="p-goal" style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "0.45rem" }}>
        <span>{g.projectedKg != null && !g.reached ? `${t("pace.onDay")}: ` : `${t("pace.goal", { n: "" }).trim()} `}<b className="u-num" dir="ltr">{end.toFixed(1)}</b></span>
        <button type="button" className="st-chip-btn" data-paper onClick={() => { vibrate("tap"); openLog("weight"); }}>
          {lang === "ar" ? "+ سجل الوزن" : "+ Weigh in"}
        </button>
      </div>
    </section>
  );
}
