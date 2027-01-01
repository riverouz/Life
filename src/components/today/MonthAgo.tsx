"use client";

import { useMemo, useState } from "react";
import { formatDay, type Day } from "@/lib/dates";
import { useEntries, useNotes, useWeights } from "@/lib/hooks";
import { quote } from "@/lib/i18n";
import { journalLines } from "@/lib/journal";
import { lookBack, tilt } from "@/lib/onThisDay";
import { vibrate } from "@/lib/haptics";
import { offerUndo } from "@/lib/undo";
import { Icon } from "../Icon";
import { Bean } from "../us/Bean";
import type { Us } from "../us/useUs";

const W = 340, H = 180, MID = 170, TOP = 116, ARM = 112;

function isMonthAgoHidden(key: string): boolean {
  try {
    return typeof window !== "undefined" && localStorage.getItem(key) === "1";
  } catch {
    return false;
  }
}

/** A month ago today: me then and me now on a seesaw, the lighter one up in the air, and what I wrote. Only when there's something kind to show. */
export function MonthAgoCard({ us }: { us: Us }) {
  const { w, lang, dir, today, myRole } = us;
  const weights = useWeights();
  const journal = useEntries("journal");
  const notes = useNotes();
  const key = `life-monthago-${today}`;
  const [gone, setGone] = useState(false);
  const r = useMemo(() => (weights && journal && notes ? lookBack(weights, journalLines(journal, notes), today) : null), [weights, journal, notes, today]);
  if (!r || gone) return null;
  if (isMonthAgoHidden(key)) return null;
  const hide = () => {
    vibrate("off");
    try {
      localStorage.setItem(key, "1");
    } catch {}
    setGone(true);
    offerUndo(w("ago"), async () => {
      try {
        localStorage.removeItem(key);
      } catch {}
      setGone(false);
    });
  };
  // Time runs the way the page reads, so then sits where a line begins.
  const then = dir === "rtl" ? 1 : -1, a = (tilt(r.lostKg ?? 0) * Math.PI) / 180, x = Math.cos(a) * ARM, y = Math.sin(a) * ARM;
  const spot = (side: number, down: number) => ({ left: `${(100 * (MID + side * x)) / W}%`, top: `${(100 * (TOP - 5 + down * y)) / H}%` });
  const [tx, nx] = [MID + then * (x + 14), MID - then * (x + 14)], k = x ? (x + 14) / x : 1;
  return (
    <section className="u ag-card st-paper" data-paper data-note={r.lostKg === null || undefined}>
      <header><h2 className="u-h2">{w("ago")}</h2><button type="button" data-paper className="u-round" onClick={hide} aria-label={w("close")}><Icon name="close" className="size-5" /></button></header>
      {r.lostKg !== null && (
        <>
          <p className="ag-less u-h">{w("ago.less", { n: r.lostKg.toFixed(1) })}</p>
          <div className="ag-swing" aria-hidden>
            <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMax slice">
              <path d={`M-200 144Q170 116 540 144V${H}H-200Z`} fill="var(--u-grass)" />
              <path d={`M${MID} ${TOP + 2}L${MID + 24} 158H${MID - 24}Z`} fill="var(--p-mine)" stroke="var(--p-mine)" strokeWidth={8} strokeLinejoin="round" />
              <path className="ag-plank" d={`M${tx} ${TOP + y * k}L${nx} ${TOP - y * k}`} stroke="#ff8a6b" strokeWidth={12} strokeLinecap="round" /><circle cx={MID} cy={TOP} r={6} fill="#fff" />
            </svg>
            <span style={spot(then, 1)}><Bean role={myRole} face="look" look={3} size={74} touch /></span>
            <span style={spot(-then, -1)}><Bean role={myRole} face="laugh" look={-3} size={74} touch act={{ key: today, do: "cheer" }} /></span>
          </div>
          <dl className="ag-two">
            {([[formatDay(r.then, { day: "numeric", month: "long" }), r.thenKg!], [w("me.today"), r.nowKg!]] as const).map(([when, kg]) => <div key={when}><dt>{when}</dt><dd><b className="u-num" dir="ltr">{kg.toFixed(1)}</b> {w("kg")}</dd></div>)}
          </dl>
        </>
      )}
      {r.note && (
        <div className="ag-note">
          <Bean role={myRole} face="calm" size={62} bust />
          <blockquote><small>{r.lostKg === null ? formatDay(r.then, { day: "numeric", month: "long" }) : w("ago.wrote")}</small><span dir="auto">{quote(r.note, lang)}</span></blockquote>
        </div>
      )}
    </section>
  );
}
