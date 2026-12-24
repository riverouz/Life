"use client";
import { useRef, useState } from "react";
import { barOf } from "@/lib/duo/now";
import { show } from "@/lib/duo/overlay";
import { SHARE_KEYS, type DayData, type Role, type ShareKey } from "@/lib/duo/types";
import { useSettings } from "@/lib/hooks";
import { openLog, type LogAt } from "@/lib/log";
import { useSeen } from "@/lib/useSeen";
import { Icon, type IconName } from "../Icon";
import { Bean, type Face } from "./Bean";
import { GameArt } from "./games/art";
import type { Us } from "./useUs";

const MOOD: Face[] = ["cry", "sad", "calm", "happy", "love"];
/** Numbers that grow through the day get a bar. Weight and waist are nobody's race, so they stay numbers. */
const BARS: ShareKey[] = ["steps", "water", "sleep", "habits", "stand", "energy", "drinks"];
const PLAIN: ShareKey[] = ["weight", "waist"];
const ICON: Partial<Record<ShareKey, IconName>> = { steps: "steps", water: "drop", sleep: "moon", habits: "check", stand: "stand", energy: "flame", drinks: "coffee", weight: "scale", waist: "ruler" };
const AT: Partial<Record<ShareKey, LogAt>> = { water: "water", sleep: "sleep", habits: "habits", stand: "stand", energy: "energy", drinks: "drinks", weight: "weight", waist: "waist" };

function text(k: ShareKey, v: DayData[ShareKey]): string {
  const n = Number(v);
  if (k === "sleep") return `${Math.floor(n / 60)}:${String(Math.round(n % 60)).padStart(2, "0")}`;
  if (k === "habits") return `${n}%`;
  if (k === "weight" || k === "waist") return n.toFixed(1);
  return n.toLocaleString("en-US");
}

/** The two days side by side: theirs grows to one side, mine to the other, and each one's mood sits on top. */
export function Both({ us }: { us: Us }) {
  const { s, w, wt, today, theirRole, myRole } = us;
  const settings = useSettings();
  const mine = s.days.find((d) => d.user_id === s.me && d.day === today)?.data ?? {};
  const theirs = s.days.find((d) => d.user_id !== s.me && d.day === today)?.data ?? {};
  const [all, setAll] = useState(false);
  const box = useRef<HTMLElement>(null);
  const seen = useSeen(box);
  const has = (k: ShareKey) => k in mine || k in theirs;
  const bars = BARS.filter(has), plain = PLAIN.filter(has);
  const shown = all ? bars : bars.slice(0, 5);
  const shares = SHARE_KEYS.some((k) => us.me?.share[k]);
  if (!bars.length && !plain.length && !has("mood") && shares) return null;
  const goal = (k: ShareKey) => (k === "water" ? settings?.waterGoal : k === "stand" ? settings?.standGoal : undefined);
  const side = (k: ShareKey, d: DayData, other: DayData, role: Role) => {
    const v = d[k];
    const got = v !== undefined && v !== false;
    return (
      <span className="b-side" data-role={role}>
        {got && <i style={{ width: `${Math.round(100 * barOf(k, Number(v), Number(other[k] ?? 0), goal(k)))}%` }}><b className="u-num" dir="ltr">{text(k, v)}</b></i>}
      </span>
    );
  };
  const head = (d: DayData, role: Role) => (
    <span className="b-head">
      <Bean role={role} face={d.mood ? (MOOD[Number(d.mood) - 1] ?? "calm") : "calm"} look={role === theirRole ? 3 : -3} size={72} bust />
      {d.workout && <span className="b-gym"><Icon name="dumbbell" className="size-5" /></span>}
    </span>
  );
  const name = (k: ShareKey) => `${w(`m.${k}`)}: ${us.name} ${theirs[k] === undefined ? "-" : text(k, theirs[k])}, ${w("you")} ${mine[k] === undefined ? "-" : text(k, mine[k])}`;
  return (
    <section ref={box} className="u-section b-both" data-seen={seen || undefined}>
      <header className="b-title"><h2 className="u-h2 u-grow">{w("both")}</h2>{!s.duels.some((d) => !d.closed_at) && <button className="u-btn u-btn-soft u-btn-sm" onClick={() => show({ k: "duel" })}><GameArt kind="tug" size={26} />{w("duel.short")}</button>}</header>
      {(bars.length > 0 || plain.length > 0 || has("mood")) && (
        <div className="b-day">
          <div className="b-row b-top">{head(theirs, theirRole)}<span />{head(mine, myRole)}</div>
          {shown.map((k) => (
            <button key={k} className="b-row" aria-label={name(k)} disabled={!AT[k]} onClick={() => openLog(AT[k] ?? null)}>
              {side(k, theirs, mine, theirRole)}
              <span className="b-mid"><Icon name={ICON[k]!} className="size-7" /></span>
              {side(k, mine, theirs, myRole)}
            </button>
          ))}
          {(all || bars.length <= 5) && plain.map((k) => (
            <button key={k} className="b-row b-plain" aria-label={name(k)} onClick={() => openLog(AT[k] ?? null)}>
              <b className="u-num" dir="ltr">{theirs[k] === undefined ? "" : text(k, theirs[k])}</b>
              <span className="b-mid"><Icon name={ICON[k]!} className="size-7" /></span>
              <b className="u-num" dir="ltr">{mine[k] === undefined ? "" : text(k, mine[k])}</b>
            </button>
          ))}
        </div>
      )}
      {!all && bars.length > 5 && <button className="u-btn u-btn-soft u-btn-sm" style={{ margin: "14px auto 0" }} onClick={() => setAll(true)}>{w("log.more")}</button>}
      {!shares && <button className="u-btn u-btn-soft" style={{ marginTop: bars.length ? 18 : 0 }} onClick={() => show({ k: "share" })}>{wt("both.none")}</button>}
    </section>
  );
}
