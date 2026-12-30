"use client";
import { useState } from "react";
import { burst } from "@/lib/burst";
import { addDays, formatDay } from "@/lib/dates";
import { rpc } from "@/lib/duo/client";
import { offerId, offerOf, STAKES } from "@/lib/duo/offer";
import { show } from "@/lib/duo/overlay";
import { amount, lastWeek } from "@/lib/duo/rules";
import { refresh } from "@/lib/duo/store";
import type { Duel, Metric } from "@/lib/duo/types";
import { markSeen, updatePrefs } from "@/lib/entries";
import { usePrefs, usePrefsRead } from "@/lib/hooks";
import { offerUndo } from "@/lib/undo";
import { vibrate } from "../ui";
import { Icon, type IconName } from "../Icon";
import { Bean, type Face } from "./Bean";
import type { Us } from "./useUs";

export const METRICS: { id: Metric; icon: IconName }[] = [{ id: "steps", icon: "steps" }, { id: "sleep", icon: "moon" }, { id: "water", icon: "drop" }];
/** Stakes are stored by key, so each reads it in their own language. */
export const stakeText = (us: Us, stake: string) => {
  const k = STAKES.find((x) => x === stake);
  return k ? us.w(k) : stake;
};

const N = "var(--u-ink)";
/** What the loser owes, drawn. Anything they made up themselves is a pen. */
export function StakeArt({ stake, size = 48 }: { stake: string; size?: number }) {
  const art: Record<string, React.ReactNode> = {
    "stake.dinner": <><path d="M5 35h38" stroke={N} strokeWidth={4} strokeLinecap="round" /><path d="M8 33a16 16 0 0 1 32 0Z" fill="#ff8a6b" /><path d="M14 29a11 11 0 0 1 7-7" stroke="#ffd1c2" strokeWidth={3.5} fill="none" strokeLinecap="round" /><circle cx={24} cy={14} r={3.500} fill={N} /></>,
    "stake.dishes": <><circle cx={21} cy={27} r={16} fill="#fff" stroke="#7cc3f7" strokeWidth={4} /><circle cx={21} cy={27} r={7.500} fill="none" stroke="#7cc3f7" strokeWidth={3} /><circle cx={38} cy={12} r={6} fill="#7cc3f7" /><circle cx={42} cy={24} r={3.500} fill="#7cc3f7" /><circle cx={30} cy={5} r={3} fill="#7cc3f7" /></>,
    "stake.movie": <><rect x={5} y={19} width={38} height={23} rx={5} fill="#46558f" /><path d="m5 17 35-10 2 7L7 24Z" fill="#8b7cf0" /><path d="m13 14.700 4 5.400M23 12l4 5.300M33 9.200l4 5.300" stroke="#fff" strokeWidth={3.500} /><path d="m20 25 10 5.500-10 5.500Z" fill="#fff" /></>,
    "stake.dance": <><path d="M18 36V11l21-5v25" stroke={N} strokeWidth={4} fill="none" strokeLinecap="round" strokeLinejoin="round" /><circle cx={12.500} cy={36} r={6.500} fill="#ff5d4d" /><circle cx={33.500} cy={31} r={6.500} fill="#ff5d4d" /></>,
  };
  return <svg viewBox="0 0 48 48" width={size} height={size} aria-hidden>{art[stake] ?? <><path d="M6 42h36" stroke={N} strokeWidth={4} strokeLinecap="round" /><path d="m13 33 2-9L33 6l8 8-18 18Z" fill="#ffc531" stroke={N} strokeWidth={3} strokeLinejoin="round" /></>}</svg>;
}

/** The duel Life offers on this Friday, when there is one to offer. */
export function useOffer(us: Us) {
  const { s, today } = us, prefs = usePrefs(), read = usePrefsRead();
  return !read ? null : offerOf({ today, days: s.days, duels: s.duels, me: s.me, seen: prefs.seen });
}

/** A duel to say yes to, on Home: the one Life offers on Fridays, or the one the other asked for. A tap on it leads to the page where everything can be changed. */
export function DuelCard({ us }: { us: Us }) {
  const { s, w, wt, today, me, myRole, theirRole, tryIt } = us;
  const offer = useOffer(us);
  const [busy, setBusy] = useState(false);
  const asked = s.duels.find((d) => !d.closed_at && !d.accepted_at), theirs = !!asked && asked.asked_by !== s.me;
  if (asked && !theirs) return <Sent us={us} d={asked} />;
  const x = asked ?? offer;
  if (!x) return null;
  const starts = asked ? asked.starts : offer!.friday, was = asked ? lastWeek(asked.metric, s.days, s.me, starts < today ? starts : today) : offer!.was;
  const lead = was ? was.mine - was.theirs : 0, faces: [Face, Face] = lead < 0 ? ["strong", "grumpy"] : ["grumpy", "strong"];
  const act = async (el: Element, job: () => Promise<unknown>, big: boolean) => {
    setBusy(true);
    if (big) { vibrate("confirm"); burst(el, myRole, 14); }
    if (await tryIt(job)) refresh(["duels", "duelDays", "posts"], 0);
    setBusy(false);
  };
  const side = (i: 0 | 1) => (
    <span className="dw-side" data-role={i ? myRole : theirRole}>
      <Bean role={i ? myRole : theirRole} face={faces[i]} look={i ? -3 : 3} size={84} bust />
      {was && <b className="u-num" dir="ltr">{amount(x.metric, i ? was.mine : was.theirs)}</b>}
    </span>
  );
  return (
    <section className="dw-card" data-card>
      <button data-paper className="dw-top" aria-label={w("duel")} onClick={() => { vibrate("tap"); show({ k: "duel" }); }}>
        {side(0)}{side(1)}
        <span className="dw-mid"><span><Icon name={METRICS.find((m) => m.id === x.metric)!.icon} className="size-6" /><b>{w(`m.${x.metric}`)}</b></span>{was && <small>{w("duel.lastweek")}</small>}</span>
      </button>
      <div className="dw-say">
        <StakeArt stake={x.stake} size={46} />
        <p><b className="u-h2">{asked ? wt("duel.asks") : w("duel.week")}</b><small>{w("duel.stake")} <bdi>{stakeText(us, x.stake)}</bdi></small></p>
      </div>
      {!me?.share[x.metric] && <p className="u-quiet dw-tell">{wt("duel.shares", { metric: w(`m.${x.metric}`) })}</p>}
      <div className="dw-go">
        <button data-paper className={`u-btn ${myRole === "bride" ? "u-btn-sun" : "u-btn-blue"}`} disabled={busy} onClick={(e) => void act(e.currentTarget, () => (asked ? rpc("duel_answer", { p_id: asked.id, p_yes: true }) : rpc("duel_ask", { p_metric: x.metric, p_stake: x.stake, p_starts: starts })), true)}>{asked ? w("duel.yes") : w("duel.ask")}</button>
        <button data-paper className="u-btn dw-no" disabled={busy} onClick={(e) => {
          vibrate("off");
          const id = offerId(fridayOf(today));
          const no = async () => {
            if (asked) await rpc("duel_answer", { p_id: asked.id, p_yes: false });
            await markSeen(id);
            if (!asked) {
              offerUndo("", async () => {
                await updatePrefs((p) => ({ seen: p.seen.filter((k) => k !== id) }));
              });
            }
          };
          void act(e.currentTarget, no, false);
        }}>{asked ? w("duel.no") : w("duel.pass")}</button>
      </div>
    </section>
  );
}
/** The last Friday, today included. */
const fridayOf = (today: string) => addDays(today, -((new Date(`${today}T00:00:00Z`).getUTCDay() + 2) % 7));

/** Asked, and not answered yet. */
function Sent({ us, d }: { us: Us; d: Duel }) {
  const { w, theirRole } = us;
  return (
    <button data-paper className="dw-sent" data-card onClick={() => { vibrate("tap"); show({ k: "duel" }); }}>
      <Bean role={theirRole} face="look" size={62} bust />
      <span className="u-grow"><b>{w("duel.sent")}</b><small>{w(`m.${d.metric}`)}{us.lang === "ar" ? "،" : ","} <bdi>{formatDay(d.starts, { weekday: "long" })}</bdi></small></span>
      <Icon name={METRICS.find((m) => m.id === d.metric)!.icon} className="size-7" />
    </button>
  );
}
