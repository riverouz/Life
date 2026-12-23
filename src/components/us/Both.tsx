"use client";
import { useState } from "react";
import { show } from "@/lib/duo/overlay";
import { SHARE_KEYS, type DayData, type ShareKey } from "@/lib/duo/types";
import { Bean, type Face } from "./Bean";
import type { Us } from "./useUs";

const MOOD: Face[] = ["cry", "sad", "calm", "happy", "love"];

/** Today's numbers next to each other. Only what each of them turned on. */
export function Both({ us }: { us: Us }) {
  const { s, w, wt, today, theirRole, myRole } = us;
  const mine = s.days.find((d) => d.user_id === s.me && d.day === today)?.data ?? {};
  const theirs = s.days.find((d) => d.user_id !== s.me && d.day === today)?.data ?? {};
  const every = SHARE_KEYS.filter((k) => k in mine || k in theirs);
  const [all, setAll] = useState(false);
  const shares = SHARE_KEYS.some((k) => us.me?.share[k]);
  const keys = all ? every : every.slice(0, 6);
  if (!keys.length && shares) return null;
  return (
    <section className="u-section">
      <h2 className="u-h2">{w("both")}</h2>
      {keys.length > 0 && (
        <div className="u-side">
          {keys.map((k) => (
            <Row key={k} label={w(`m.${k}`)} a={<Cell k={k} d={theirs} role={theirRole} us={us} />} b={<Cell k={k} d={mine} role={myRole} us={us} />} />
          ))}
        </div>
      )}
      {every.length > keys.length && <button className="u-btn u-btn-soft u-btn-sm" style={{ margin: "14px auto 0" }} onClick={() => setAll(true)}>{w("log.more")}</button>}
      {!shares && <button className="u-btn u-btn-soft" style={{ marginTop: keys.length ? 18 : 0 }} onClick={() => show({ k: "share" })}>{wt("both.none")}</button>}
    </section>
  );
}
function Row({ a, b, label }: { a: React.ReactNode; b: React.ReactNode; label: string }) {
  return (<><b className="u-num">{a}</b><span>{label}</span><b className="u-num">{b}</b></>);
}
function Cell({ k, d, role, us }: { k: ShareKey; d: DayData; role: "groom" | "bride"; us: Us }) {
  const v = d[k];
  if (v === undefined || v === false) return <span style={{ padding: 0 }}>·</span>;
  if (k === "mood") return <Bean role={role} face={MOOD[Number(v) - 1] ?? "calm"} size={40} bust className="u-inline" />;
  if (k === "workout") return <>{us.w("done")}</>;
  if (k === "sleep") return <>{Math.floor(Number(v) / 60)}:{String(Math.round(Number(v) % 60)).padStart(2, "0")}</>;
  if (k === "habits") return <>{Number(v)}%</>;
  if (k === "weight" || k === "waist") return <>{Number(v).toFixed(1)}</>;
  return <>{Number(v).toLocaleString("en-US")}</>;
}
