"use client";
import { useState } from "react";
import { addDays, formatDay } from "@/lib/dates";
import { rpc } from "@/lib/duo/client";
import { STAKES } from "@/lib/duo/offer";
import { amount, duelScore, lastWeek } from "@/lib/duo/rules";
import { post, refresh } from "@/lib/duo/store";
import type { Duel, Metric, Role } from "@/lib/duo/types";
import { toast } from "@/lib/toast";
import { vibrate } from "../ui";
import { Icon } from "../Icon";
import { Bean, type Face } from "./Bean";
import { METRICS, StakeArt, stakeText, useOffer } from "./DuelCard";
import { Count, Over } from "./parts";
import type { Us } from "./useUs";

/** Clamp preview arena split safely without 0/0 NaN when both sides are zero. */
export function duelPreviewShare(was: { mine: number; theirs: number } | null): number {
  if (!was) return 0.5;
  const all = was.mine + was.theirs;
  if (!Number.isFinite(all) || all <= 0) return 0.5;
  return Math.min(0.62, Math.max(0.38, was.theirs / all));
}

/** The two of them face to face. In a running duel each one's ground is as wide as their share of it. */
function Ring({ us, faces, share = 0.5, scores }: { us: Us; faces: [Face, Face]; share?: number; scores?: [React.ReactNode, React.ReactNode] }) {
  const side = (role: Role, i: 0 | 1) => (
    <div className="d-side" data-role={role} style={{ flexGrow: i ? 1 - share : share }}>
      <span className="d-pea"><Bean role={role} face={faces[i]} look={i ? -3 : 3} touch act={{ key: 1, do: i ? "nod" : "hop" }} /></span>
      {scores?.[i]}
    </div>
  );
  return <div className="d-ring" data-scores={!!scores || undefined}>{side(us.theirRole, 0)}{side(us.myRole, 1)}</div>;
}

export function DuelOver({ us, close }: { us: Us; close: () => void }) {
  const { s, w, wt, today, myRole, tryIt } = us;
  const duel = s.duels.find((d) => !d.closed_at);
  // Opened from Life's own offer, it stands ready with that; the week then counts from Friday.
  const offer = useOffer(us), starts = offer?.friday ?? today;
  const [metric, setMetric] = useState<Metric>(offer?.metric ?? "steps");
  const [stake, setStake] = useState<string>(offer?.stake ?? "stake.dinner");
  const [busy, setBusy] = useState(false);
  const act = async (job: () => Promise<unknown>, then?: () => void) => {
    setBusy(true);
    if (await tryIt(job)) {
      refresh(["duels", "duelDays", "posts"], 0);
      then?.();
    }
    setBusy(false);
  };
  const on = !!duel?.accepted_at;
  const past = s.duels.filter((d) => d.closed_at).slice(0, 8);
  const own = !STAKES.some((x) => x === stake);
  const go = `u-btn ${myRole === "bride" ? "u-btn-sun" : "u-btn-blue"}`;
  const asked = duel?.asked_by === s.me;
  // The last seven days as if they had been one: it says at once who has something to win back.
  const was = lastWeek(duel?.metric ?? metric, s.days, s.me, today);
  const share = duelPreviewShare(was), lead = was ? was.mine - was.theirs : 0;
  const old = (v: number) => <Count key="was" className="u-num d-was" n={v} show={(x) => amount(duel?.metric ?? metric, x)} />;
  const again = !duel ? past[0] : undefined;
  return (
    <Over title={w("duel")} tone="d-over" onClose={close}>
      {duel && on ? <Running us={us} d={duel} past={past} /> : (
        <>
          <Ring us={us} faces={!duel ? (lead < 0 ? ["laugh", "grumpy"] : ["grumpy", "strong"]) : asked ? ["look", "strong"] : ["strong", "look"]} share={share} scores={was ? [old(was.theirs), old(was.mine)] : undefined} />
          <div className="d-sheet">
            {was && <p className="d-said">{w("duel.lastweek")}</p>}
            {!duel ? (
              <>
                {again && (
                  <button data-paper className="d-again" disabled={busy} onClick={() => { vibrate("confirm"); void act(() => rpc("duel_ask", { p_metric: again.metric, p_stake: again.stake, p_starts: starts })); }}>
                    {(() => { const won = s.members.find((m) => m.user_id === again.winner); return won ? <Bean role={won.role} face="laugh" size={54} bust /> : <StakeArt stake={again.stake} size={40} />; })()}
                    <span className="u-grow"><b>{w("duel.again")}</b><small><bdi>{w(`m.${again.metric}`)}</bdi>, <bdi>{stakeText(us, again.stake)}</bdi></small></span>
                    <Icon name="repeat" className="size-6" />
                  </button>
                )}
                <div className="d-three" role="radiogroup" aria-label={w("duel.metric")}>
                  {METRICS.map((m) => <button key={m.id} data-paper role="radio" aria-checked={m.id === metric} data-role={myRole} onClick={() => { vibrate("tick"); setMetric(m.id); }}><Icon name={m.icon} className="size-9" /><b>{w(`m.${m.id}`)}</b></button>)}
                </div>
                <h2 className="u-h2">{w("duel.stake")}</h2>
                <div className="d-stakes d-slide no-scrollbar" role="radiogroup" aria-label={w("duel.stake")}>
                  {STAKES.map((k) => <button key={k} data-paper role="radio" aria-checked={k === stake} onClick={() => { vibrate("tick"); setStake(k); }}><StakeArt stake={k} size={40} /><b>{w(k)}</b></button>)}
                  <button data-paper role="radio" aria-checked={own} onClick={() => { vibrate("tick"); if (!own) setStake(""); }}><Icon name="pen" className="size-8" /><b>{w("stake.own")}</b></button>
                </div>
                {own && <input className="u-field" autoFocus maxLength={80} value={stake} aria-label={w("stake.own")} placeholder={w("stake.own")} onChange={(e) => setStake(e.target.value)} />}
                <div className="d-foot">
                  <button data-paper className={go} disabled={busy || !stake.trim()} onClick={() => void act(() => rpc("duel_ask", { p_metric: metric, p_stake: stake.trim(), p_starts: starts }))}>{w("duel.ask")}</button>
                  <p className="u-quiet">{wt("duel.shares", { metric: w(`m.${metric}`) })}</p>
                </div>
              </>
            ) : (
              <>
                <h2 className="u-h" style={{ textAlign: "center" }}>{asked ? w("duel.sent") : wt("duel.asks")}</h2>
                <Bet us={us} d={duel} />
                <div className="d-foot">
                  {!asked && <button data-paper className={go} disabled={busy} onClick={() => void act(() => rpc("duel_answer", { p_id: duel.id, p_yes: true }))}>{w("duel.yes")}</button>}
                  <button data-paper className="u-btn u-btn-soft" disabled={busy} onClick={() => void act(() => rpc("duel_answer", { p_id: duel.id, p_yes: false }), close)}>{asked ? w("cancel") : w("duel.no")}</button>
                  {!asked && <p className="u-quiet">{wt("duel.shares", { metric: w(`m.${duel.metric}`) })}</p>}
                </div>
              </>
            )}
            <Past us={us} list={past} />
          </div>
        </>
      )}
    </Over>
  );
}

/** What it's about and what it costs, side by side. */
function Bet({ us, d }: { us: Us; d: Duel }) {
  const { w } = us;
  return (
    <div className="d-bet">
      <span className="u-mist st-paper" data-paper><Icon name={METRICS.find((m) => m.id === d.metric)?.icon ?? "steps"} className="size-10" /><b>{w(`m.${d.metric}`)}</b></span>
      <span className="u-coral st-paper" data-paper><StakeArt stake={d.stake} size={44} /><b><small>{w("duel.stake")}</small> <bdi>{stakeText(us, d.stake)}</bdi></b></span>
    </div>
  );
}

function Past({ us, list }: { us: Us; list: Duel[] }) {
  const { s, w } = us;
  if (!list.length) return null;
  return (
    <section style={{ marginTop: 8 }}>
      <h2 className="u-h2" style={{ marginBottom: 8 }}>{w("duel.past")}</h2>
      {list.map((d) => {
        const winner = s.members.find((m) => m.user_id === d.winner);
        return (
          <div key={d.id} className="u-row st-paper" data-paper>
            {winner ? <Bean role={winner.role} face="laugh" size={48} bust /> : <Icon name="hand" className="size-6" />}
            <span className="u-grow" style={{ fontWeight: 700 }}>{w(`m.${d.metric}`)}<span className="u-quiet" style={{ display: "block", fontWeight: 500 }}><bdi>{stakeText(us, d.stake)}</bdi></span></span>
            <span className="u-quiet">{formatDay(d.starts, { day: "numeric", month: "short" })}</span>
          </div>
        );
      })}
    </section>
  );
}

function Running({ us, d, past }: { us: Us; d: Duel; past: Duel[] }) {
  const { s, w, today, theirRole, myRole } = us;
  const sc = duelScore(d, s.duelDays, s.me, today);
  const days = s.duelDays.filter((x) => x.duel_id === d.id);
  const list = [...Array(7)].map((_, i) => addDays(d.starts, i));
  const top = Math.max(1, ...days.map((x) => x.value));
  const all = sc.mine + sc.theirs;
  // A narrow lead still shows, and a wide one never pushes the other off the screen.
  const share = all ? Math.min(0.66, Math.max(0.34, 0.5 - sc.pull * 0.16)) : 0.5;
  const [pick, setPick] = useState<string | null>(null);
  const [shared, setShared] = useState(false);
  const of = (day: string, mine: boolean) => days.find((x) => x.day === day && (x.user_id === s.me) === mine)?.value ?? 0;
  const [theirs, mine] = pick ? [of(pick, false), of(pick, true)] : [sc.theirs, sc.mine];
  const face = (lead: number): Face => (lead > 0 ? "laugh" : lead < 0 ? "grumpy" : "calm");
  const n = (v: number) => <Count key="n" className="u-big u-num d-n" n={v} show={(x) => amount(d.metric, x)} />;
  return (
    <>
      <Ring us={us} faces={pick ? [face(theirs - mine), face(mine - theirs)] : [face(-sc.pull), face(sc.pull)]} share={share} scores={[n(theirs), n(mine)]} />
      <div className="d-sheet">
        <h2 className="u-h" style={{ textAlign: "center" }}>{pick ? formatDay(pick, { weekday: "long", day: "numeric", month: "long" }) : sc.ended ? w("duel.count") : sc.mine === sc.theirs ? w("duel.level") : sc.mine > sc.theirs ? w("duel.ahead") : w("duel.behind")}</h2>
        <div className="d-week">
          {list.map((day) => {
            const v = (mine: boolean) => of(day, mine);
            const col = (mine: boolean) => <i data-role={v(mine) ? (mine ? myRole : theirRole) : undefined} style={{ height: `${Math.max(9, (100 * v(mine)) / top)}%` }} className="u-col u-live" />;
            return <button key={day} data-paper aria-pressed={pick === day} disabled={day > today} data-today={day === today || undefined} aria-label={`${formatDay(day, { weekday: "long" })}: ${us.name} ${amount(d.metric, v(false))}, ${w("you")} ${amount(d.metric, v(true))}`} onClick={() => { vibrate("tick"); setPick(pick === day ? null : day); }}><span>{col(false)}{col(true)}</span><b>{formatDay(day, { weekday: "narrow" })}</b></button>;
          })}
        </div>
        {!sc.ended && sc.theirs > sc.mine && <p className="d-need">{w("duel.need", { n: amount(d.metric, sc.theirs - sc.mine) })}</p>}
        <p className="u-quiet" style={{ textAlign: "center", fontWeight: 700 }}>{sc.ended ? "" : sc.left === 1 ? w("duel.last") : w("duel.left", { n: sc.left })}</p>
        {s.phase === "paired" && (
          <div style={{ display: "flex", justifyContent: "center" }}>
            <button type="button" className="st-chip-btn" data-paper disabled={shared} onClick={() => {
              const body = `⚔️ ${w(`m.${d.metric}`)}: ${amount(d.metric, sc.mine)} – ${amount(d.metric, sc.theirs)}`;
              setShared(true);
              vibrate("done");
              toast("💬", us.lang === "ar" ? "انرسلت للشات" : "Shared to chat");
              void post({ kind: "text", body }).catch(() => setShared(false));
            }}>
              {shared ? (us.lang === "ar" ? "انرسلت للشات ✓" : "Shared ✓") : (us.lang === "ar" ? "💬 شارك النتيجة" : "💬 Share score")}
            </button>
          </div>
        )}
        <Bet us={us} d={d} />
        <Past us={us} list={past} />
      </div>
    </>
  );
}
