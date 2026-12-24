"use client";
import type { CSSProperties } from "react";
import { addDays, type Day } from "@/lib/dates";
import { show } from "@/lib/duo/overlay";
import { openLog } from "@/lib/log";
import { LINES, STAT_IDS, summarize, type StatId } from "@/lib/stats";
import { Icon } from "../../Icon";
import { vibrate } from "../../ui";
import { Bean, type Face } from "../Bean";
import type { Us } from "../useUs";
import { LOOK, told, useGoals } from "./data";

export const MOOD_FACES: Face[] = ["cry", "sad", "calm", "happy", "love"];
/** These are worth a place before they were ever noted. The others come once there is something to show. */
const ALWAYS: ReadonlySet<StatId> = new Set<StatId>(["sleep", "weight", "mood", "water"]);

/** One tile per number: where it stands, and its last seven days. A tap opens its page. */
export function Tiles({ us, series, skip }: { us: Us; series: Record<StatId, Map<Day, number>>; /** What the rings above already tell. */ skip: readonly StatId[] }) {
  const { w, today, myRole } = us;
  const goals = useGoals();
  const month = addDays(today, -30);
  const ids = STAT_IDS.filter((id) => id !== "habits" && !skip.includes(id) && (ALWAYS.has(id) || [...series[id].keys()].some((d) => d > month && d <= today)));
  return (
    <section className="v-sec">
      <header><h2 className="u-h">{w("st.body")}</h2></header>
      <div className="v-tiles">
        {ids.map((id) => {
          const s = series[id], now = s.get(today), days = [...s.keys()].filter((d) => d <= today).sort(), last = days.at(-1), v = now ?? (last ? s.get(last)! : null);
          const { slots, delta } = summarize(id, s, today, 7, goals[id]);
          return (
            <button key={id} data-card className="v-tile" style={{ "--hue": LOOK[id].hue } as CSSProperties} data-old={now === undefined || undefined} onClick={() => { vibrate("tap"); if (v === null) openLog(LOOK[id].at ?? null); else show({ k: "stat", id }); }}>
              <span className="v-name"><i><Icon name={LOOK[id].icon} className="size-5" /></i>{w(`st.${id}`)}</span>
              {v === null ? <span className="v-plus"><Icon name="plus" className="size-7" /></span> : (
                <>
                  {id === "mood" ? <Bean role={myRole} face={MOOD_FACES[Math.round(v) - 1] ?? "calm"} size={62} bust /> : <b className="v-val u-num" dir="ltr">{told(id, v)}</b>}
                  <Spark id={id} values={slots.map((x) => x.value)} goal={goals[id]} />
                </>
              )}
              <span className="n-hidden">{delta === null ? "" : `${delta > 0 ? "+" : ""}${delta.toFixed(1)}`}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}

/** Seven days, very small. */
function Spark({ id, values, goal }: { id: StatId; values: (number | null)[]; goal?: number }) {
  const got = values.filter((x): x is number => x !== null);
  if (!got.length) return null;
  const hi = Math.max(...got, LINES.has(id) ? -Infinity : (goal ?? 0)), lo = LINES.has(id) ? Math.min(...got) : 0;
  const y = (v: number) => 26 - ((v - lo) / Math.max(hi - lo, 1e-6)) * 22;
  if (LINES.has(id)) {
    const pts = values.flatMap((v, i) => (v === null ? [] : [[4 + i * 12, y(v)] as const]));
    return (
      <svg viewBox="0 0 80 30" className="v-spark" aria-hidden>
        <path d={pts.map(([x, b], i) => `${i ? "L" : "M"}${x} ${b.toFixed(1)}`).join("")} fill="none" stroke="var(--hue)" strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" />
        <circle cx={pts.at(-1)![0]} cy={pts.at(-1)![1]} r={4} fill="var(--u-paper)" stroke="var(--hue)" strokeWidth={3} />
      </svg>
    );
  }
  return <svg viewBox="0 0 80 30" className="v-spark" aria-hidden>{values.map((v, i) => { const h = v === null ? 3 : Math.max(4, 30 - y(v)); return <rect key={i} x={i * 11.6} y={30 - h} width={8.4} height={h} rx={4.2} fill={v === null ? "var(--p-off)" : "var(--hue)"} opacity={v !== null && i < 6 ? 0.45 : 1} />; })}</svg>;
}
