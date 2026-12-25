"use client";
import { useState } from "react";
import { addDays, formatDay } from "@/lib/dates";
import { rpc } from "@/lib/duo/client";
import { amount, duelScore, lastWeek } from "@/lib/duo/rules";
import { refresh } from "@/lib/duo/store";
import type { Duel, Metric, Role } from "@/lib/duo/types";
import { vibrate } from "../ui";
import { Icon, type IconName } from "../Icon";
import { Bean, type Face } from "./Bean";
import { Count, Over } from "./parts";
import type { Us } from "./useUs";

const METRICS: { id: Metric; icon: IconName }[] = [{ id: "steps", icon: "steps" }, { id: "sleep", icon: "moon" }, { id: "water", icon: "drop" }];
const STAKES = ["stake.dinner", "stake.dishes", "stake.movie", "stake.dance"] as const;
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
  const [metric, setMetric] = useState<Metric>("steps");
  const [stake, setStake] = useState<string>("stake.dinner");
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
  const was = lastWeek(duel?.metric ?? metric, s.days, s.me, today), all = was ? was.mine + was.theirs : 0;
  const share = was ? Math.min(0.62, Math.max(0.38, was.theirs / all)) : 0.5, lead = was ? was.mine - was.theirs : 0;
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
                  <button className="d-again" disabled={busy} onClick={() => { vibrate("confirm"); void act(() => rpc("duel_ask", { p_metric: again.metric, p_stake: again.stake, p_starts: today })); }}>
                    {(() => { const won = s.members.find((m) => m.user_id === again.winner); return won ? <Bean role={won.role} face="laugh" size={54} bust /> : <StakeArt stake={again.stake} size={40} />; })()}
                    <span className="u-grow"><b>{w("duel.again")}</b><small><bdi>{w(`m.${again.metric}`)}</bdi>, <bdi>{stakeText(us, again.stake)}</bdi></small></span>
                    <Icon name="repeat" className="size-6" />
                  </button>
                )}
                <div className="d-three" role="radiogroup" aria-label={w("duel.metric")}>
                  {METRICS.map((m) => <button key={m.id} role="radio" aria-checked={m.id === metric} data-role={myRole} onClick={() => { vibrate("tick"); setMetric(m.id); }}><Icon name={m.icon} className="size-9" /><b>{w(`m.${m.id}`)}</b></button>)}
                </div>
                <h2 className="u-h2">{w("duel.stake")}</h2>
                <div className="d-stakes d-slide no-scrollbar" role="radiogroup" aria-label={w("duel.stake")}>
                  {STAKES.map((k) => <button key={k} role="radio" aria-checked={k === stake} onClick={() => { vibrate("tick"); setStake(k); }}><StakeArt stake={k} size={40} /><b>{w(k)}</b></button>)}
                  <button role="radio" aria-checked={own} onClick={() => { vibrate("tick"); if (!own) setStake(""); }}><Icon name="pen" className="size-8" /><b>{w("stake.own")}</b></button>
                </div>
                {own && <input className="u-field" autoFocus maxLength={80} value={stake} aria-label={w("stake.own")} placeholder={w("stake.own")} onChange={(e) => setStake(e.target.value)} />}
                <div className="d-foot">
                  <button className={go} disabled={busy || !stake.trim()} onClick={() => void act(() => rpc("duel_ask", { p_metric: metric, p_stake: stake.trim(), p_starts: today }))}>{w("duel.ask")}</button>
                  <p className="u-quiet">{wt("duel.shares", { metric: w(`m.${metric}`) })}</p>
                </div>
              </>
            ) : (
              <>
                <h2 className="u-h" style={{ textAlign: "center" }}>{asked ? w("duel.sent") : wt("duel.asks")}</h2>
                <Bet us={us} d={duel} />
                <div className="d-foot">
                  {!asked && <button className={go} disabled={busy} onClick={() => void act(() => rpc("duel_answer", { p_id: duel.id, p_yes: true }))}>{w("duel.yes")}</button>}
                  <button className="u-btn u-btn-soft" disabled={busy} onClick={() => void act(() => rpc("duel_answer", { p_id: duel.id, p_yes: false }), close)}>{asked ? w("cancel") : w("duel.no")}</button>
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
      <span className="u-mist"><Icon name={METRICS.find((m) => m.id === d.metric)?.icon ?? "steps"} className="size-10" /><b>{w(`m.${d.metric}`)}</b></span>
      <span className="u-coral"><StakeArt stake={d.stake} size={44} /><b><small>{w("duel.stake")}</small> <bdi>{stakeText(us, d.stake)}</bdi></b></span>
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
          <div key={d.id} className="u-row">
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
            return <button key={day} aria-pressed={pick === day} disabled={day > today} data-today={day === today || undefined} aria-label={`${formatDay(day, { weekday: "long" })}: ${us.name} ${amount(d.metric, v(false))}, ${w("you")} ${amount(d.metric, v(true))}`} onClick={() => { vibrate("tick"); setPick(pick === day ? null : day); }}><span>{col(false)}{col(true)}</span><b>{formatDay(day, { weekday: "narrow" })}</b></button>;
          })}
        </div>
        {!sc.ended && sc.theirs > sc.mine && <p className="d-need">{w("duel.need", { n: amount(d.metric, sc.theirs - sc.mine) })}</p>}
        <p className="u-quiet" style={{ textAlign: "center", fontWeight: 700 }}>{sc.ended ? "" : sc.left === 1 ? w("duel.last") : w("duel.left", { n: sc.left })}</p>
        <Bet us={us} d={d} />
        <Past us={us} list={past} />
      </div>
    </>
  );
}
