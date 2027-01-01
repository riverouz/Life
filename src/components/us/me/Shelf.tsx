"use client";
import { useRef, useState, type CSSProperties } from "react";
import type { Badge } from "@/lib/badges";
import type { Key } from "@/lib/i18n";
import { useSeen } from "@/lib/useSeen";
import { useI18n } from "@/lib/useI18n";
import { vibrate } from "@/lib/haptics";
import { Bean } from "../Bean";
import { Pan } from "../parts";
import { useUs } from "../useUs";

/** A round with twelve soft waves for an edge, in a box of 100. */
const ROSETTE = (() => {
  let d = "";
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2, b = ((i + 0.5) / 12) * Math.PI * 2, c = ((i + 1) / 12) * Math.PI * 2, pt = (x: number, r: number) => `${(50 + Math.cos(x) * r).toFixed(1)} ${(50 + Math.sin(x) * r).toFixed(1)}`; d += `${i ? "" : `M${pt(a, 43.5)}`}Q${pt(b, 55)} ${pt(c, 43.5)}`; }
  return `${d}Z`;
})();
const HUES: Record<string, string> = {
  firstWeigh: "var(--v-weight)", lost2: "var(--v-weight)", lost5: "var(--v-weight)", lost10: "var(--v-mood)", tape: "var(--v-weight)", water7: "var(--p-water)", sleep7: "var(--p-sleep)", gym10: "var(--p-gym)", gym30: "var(--p-gym)", streak21: "var(--v-mood)",
  breathe10: "var(--v-steps)", crave5: "var(--v-steps)", lighter: "var(--v-steps)", tall: "var(--v-steps)", journal7: "#ff8a6b", grateful14: "#ff8a6b", letter: "#ff8a6b", groom14: "var(--v-stand)", photo: "var(--v-stand)", chal1: "var(--v-mood)", chal4: "var(--v-mood)", mic: "var(--v-cup)", dance: "var(--v-cup)",
};
const num = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));

export function Medal({ b, size }: { b: Badge; size?: string }) {
  const pct = Math.max(3, Math.min(100, (100 * b.have) / Math.max(1, b.target)));
  return (
    <span className="lk-medal" data-got={b.earned || undefined} style={{ "--hue": HUES[b.id] ?? "var(--p-mine)", ...(size ? { width: size } : null) } as CSSProperties} aria-hidden>
      <svg viewBox="0 0 100 100"><path d={ROSETTE} className="lk-rosette" /><circle cx={50} cy={50} r={35} className="lk-inner" />{!b.earned && b.have > 0 && <circle cx={50} cy={50} r={35} pathLength={100} transform="rotate(-90 50 50)" className="lk-sofar" strokeDasharray={`${pct} 100`} />}</svg>
      <i>{b.emoji}</i>
    </span>
  );
}

const ROW = 4;
/** What was won stands on boards; the three closest wait under them with how far along they are; the rest are small. */
export function Medals({ list }: { list: Badge[] }) {
  const { t } = useI18n();
  const { w, myRole } = useUs();
  const [pick, setPick] = useState<string | null>(null);
  const box = useRef<HTMLDivElement>(null), seen = useSeen(box);
  const got = list.filter((b) => b.earned), left = list.filter((b) => !b.earned), near = left.filter((b) => b.have > 0).slice(0, 3), rest = left.filter((b) => !near.includes(b));
  const name = (b: Badge) => t(`badge.${b.id}` as Key), open = (b: Badge) => { vibrate("tap"); setPick(b.id); };
  const chosen = list.find((b) => b.id === pick);
  const boards = Array.from({ length: Math.ceil(got.length / ROW) }, (_, i) => got.slice(i * ROW, i * ROW + ROW));
  return (
    <section className="u v-sec lk-shelf">
      <header><h2 className="u-h">{w("medals")}</h2><b className="u-num" dir="ltr">{got.length}<small> / {list.length}</small></b></header>
      <div ref={box} data-seen={seen || undefined}>
        {boards.map((row, r) => <div key={r} className="lk-board st-paper" data-paper>{row.map((b, i) => <button key={b.id} type="button" aria-label={name(b)} style={{ "--i": r * ROW + i } as CSSProperties} onClick={() => open(b)}><Medal b={b} /></button>)}</div>)}
      </div>
      {near.length > 0 && <><h3 className="u-h2">{w("medals.near")}</h3><div className="lk-near">{near.map((b) => <button key={b.id} type="button" className="st-paper" data-paper onClick={() => open(b)}><Medal b={b} /><b>{name(b)}</b><small className="u-num" dir="ltr">{num(b.have)} / {b.target}</small></button>)}</div></>}
      {rest.length > 0 && <div className="lk-yet">{rest.map((b) => <button key={b.id} type="button" aria-label={name(b)} onClick={() => open(b)}><Medal b={b} /></button>)}</div>}
      {chosen && (
        <Pan title={name(chosen)} onClose={() => setPick(null)}>
          <div className="lk-won">
            <Medal b={chosen} size="8.5rem" />
            <p>{t(`badge.${chosen.id}.how` as Key)}</p>
            {chosen.earned ? (
              <Bean role={myRole} face="star" size={96} bust act={{ key: chosen.id, do: ["cheer", "dance"] }} />
            ) : (
              <>
                <progress className="st-work-prog" style={{ width: "100%" }} value={chosen.have} max={Math.max(1, chosen.target)} />
                <b className="u-num" dir="ltr">{num(chosen.have)} / {chosen.target} ({Math.round((100 * chosen.have) / Math.max(1, chosen.target))}%)</b>
              </>
            )}
          </div>
        </Pan>
      )}
    </section>
  );
}
