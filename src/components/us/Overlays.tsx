"use client";
import { useEffect, useMemo, useState } from "react";
import { addDays, formatDay } from "@/lib/dates";
import { rpc } from "@/lib/duo/client";
import { show, useOver } from "@/lib/duo/overlay";
import { questionFor, questionText } from "@/lib/duo/questions";
import { amount, duelScore, goalSum, partOf, revealState, slotAt } from "@/lib/duo/rules";
import { peekDuo, post, refresh, upload } from "@/lib/duo/store";
import { SHARE_KEYS, type MealSlot, type Metric, type Reveal, type ShareKey } from "@/lib/duo/types";
import { vibrate } from "../ui";
import { Icon } from "../Icon";
import { Bean, Cloche } from "./Bean";
import { Count, Over, Pan, Photo, PickPhoto } from "./parts";
import { isStill } from "./pea/stage";
import { GOALS, goalText } from "./goals";
import { useHour, useUs, type Us } from "./useUs";

const SLOTS: MealSlot[] = ["breakfast", "lunch", "dinner", "snack"];

export function Overlays() {
  const over = useOver();
  const us = useUs();
  if (!over || us.s.phase === "loading") return null;
  if (us.s.phase !== "paired") return null;
  const close = () => show(null);
  switch (over.k) {
    case "camera": return <CameraPan us={us} close={close} />;
    case "plate": return <Plate key={over.day + over.slot} us={us} day={over.day} slot={over.slot} first={over.file} close={close} />;
    case "question": return <Ask us={us} day={over.day} close={close} />;
    case "duel": return <DuelOver us={us} close={close} />;
    case "goal": return <Goals us={us} close={close} />;
    case "share": return <Pan title={us.wt("me.sees")} onClose={close}><ShareList us={us} /></Pan>;
  }
}

/** The camera button: hide a plate, or send a photo straight away. */
function CameraPan({ us, close }: { us: Us; close: () => void }) {
  const { w, s, today } = us;
  const hour = useHour();
  const [picked, setPicked] = useState<MealSlot | null>(null);
  const slot = picked ?? slotAt(hour ?? 12);
  const opened = revealState(s.reveals.find((r) => r.kind === "meal" && r.day === today && r.slot === slot), s.me) === "open";
  return (
    <Pan title={w("plate.hide")} onClose={close}>
      <div className="u-stack">
        <div className="u-chips">
          {SLOTS.map((x) => <button key={x} className="u-chip" aria-pressed={x === slot} onClick={() => setPicked(x)}>{w(`slot.${x}`)}</button>)}
        </div>
        <p className="u-quiet">{opened ? w("plate.open") : w("plate.empty")}</p>
        {opened ? (
          <button className="u-btn u-btn-sun" onClick={() => show({ k: "plate", day: today, slot })}>{w("q.open")}</button>
        ) : (
          <PickPhoto camera className="u-btn u-btn-sun" onPick={(file) => show({ k: "plate", day: today, slot, file })}><Icon name="camera" className="size-6" />{w("plate.shoot")}</PickPhoto>
        )}
        <PickPhoto className="u-btn u-btn-soft" onPick={(photo) => { void post({ kind: "photo", photo }); close(); }}><Icon name="send" className="size-6" />{w("chat.camera")}</PickPhoto>
      </div>
    </Pan>
  );
}

/** Two halves: theirs on top under its lid, mine below. Both lids go up together. */
function Plate({ us, day, slot, first, close }: { us: Us; day: string; slot: MealSlot; first?: Blob; close: () => void }) {
  const { s, w, wt, myRole, theirRole, tryIt, today } = us;
  const [file, setFile] = useState<Blob | null>(first ?? null);
  const [busy, setBusy] = useState(false);
  const url = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);
  useEffect(() => () => void (url && URL.revokeObjectURL(url)), [url]);
  const r = s.reveals.find((x) => x.kind === "meal" && x.day === day && x.slot === slot);
  const st = revealState(r, s.me);
  const mine = partOf(s.parts, r, s.me);
  const theirs = partOf(s.parts, r, us.them?.user_id);
  const them = st === "theirs" || st === "open";
  const [lifted, setLifted] = useState(st === "open");
  useEffect(() => {
    if (st !== "open" || lifted || !theirs) return;
    vibrate(20);
    const id = setTimeout(() => setLifted(true), isStill() ? 0 : 520);
    return () => clearTimeout(id);
  }, [st, lifted, theirs]);

  const seal = async () => {
    if (!file) return;
    setBusy(true);
    const ok = await tryIt(async () => {
      const photo = await upload(file);
      const now = await rpc<Reveal>("reveal_put", { p_kind: "meal", p_day: day, p_slot: slot, p_photo: photo });
      if (now.opened_at) vibrate(24);
      refresh(["reveals", "parts", "posts"], 0);
    });
    setBusy(false);
    if (ok) setFile(null);
  };
  const show2 = st === "open" && lifted;
  const shot = file ? "file" : mine ? "mine" : null;
  const Half = ({ role, children }: { role: "groom" | "bride"; children: React.ReactNode }) => <div className={`u-half ${role === "bride" ? "u-sun" : "u-blue"}`}>{children}</div>;

  return (
    <Over title={w(`slot.${slot}`)} tone={theirRole === "bride" ? "u-sun" : "u-blue"} onClose={close}>
      {Half({ role: theirRole, children: show2 ? (
        <div className="u-peek u-pop u-live"><Bean role={theirRole} face="laugh" size={84} bust touch /><div className="u-frame"><Photo path={theirs?.photo} alt={us.name} /></div></div>
      ) : (
        <>
          <div style={{ position: "relative", display: "grid", justifyItems: "center" }}>
            {them && <Bean role={theirRole} face={file ? "laugh" : "happy"} size={150} bust touch className={`u-lidsit ${st === "open" ? "u-tossed" : ""}`} />}
            <Cloche role={theirRole} size={248} up={st === "open"} />
          </div>
          <p style={{ fontWeight: 700 }}>{them ? wt("plate.theirs") : w("plate.wait")}</p>
        </>
      ) })}
      {Half({ role: myRole, children: (
        <>
          {shot ? (
            <div className="u-peek">
              <Bean role={myRole} face={show2 ? "love" : file ? "wink" : "happy"} size={84} bust touch />
              <div className="u-frame">
              {/* eslint-disable-next-line @next/next/no-img-element -- a picture still on this phone */}
              {file && url ? <img src={url} alt="" /> : <Photo path={mine?.photo} alt={w("you")} />}
              </div>
            </div>
          ) : day === today && st !== "open" ? (
            <div style={{ display: "grid", gap: 12, width: "min(100%, 21rem)", justifyItems: "center" }}>
              <Bean role={myRole} face="look" size={92} bust />
              <PickPhoto camera className={`u-btn ${myRole === "bride" ? "u-btn-sun" : "u-btn-blue"}`} onPick={setFile}><Icon name="camera" className="size-6" />{w("plate.shoot")}</PickPhoto>
              <PickPhoto className="u-btn u-btn-soft" onPick={setFile}>{w("plate.pick")}</PickPhoto>
            </div>
          ) : null}
        </>
      ) })}
      {(file || (st === "mine" && day === today)) && (
        <div className={`u-foot ${myRole === "bride" ? "u-sun" : "u-blue"}`}>
          {file && <button className="u-btn" disabled={busy} onClick={() => void seal()}>{st === "theirs" ? w("plate.lift") : w("plate.seal")}</button>}
          {!file && <PickPhoto camera className="u-btn u-btn-soft" onPick={setFile}>{w("plate.again")}</PickPhoto>}
        </div>
      )}
    </Over>
  );
}

function Ask({ us, day, close }: { us: Us; day: string; close: () => void }) {
  const { s, w, wt, myRole, theirRole, me, them, tryIt, lang } = us;
  const q = questionFor(s.couple?.id ?? "", day);
  const r = s.reveals.find((x) => x.kind === "question" && x.day === day);
  const st = revealState(r, s.me);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const mine = partOf(s.parts, r, s.me)?.body;
  const theirs = partOf(s.parts, r, them?.user_id)?.body;
  const put = async (body: string) => {
    setBusy(true);
    await tryIt(async () => {
      await rpc("reveal_put", { p_kind: "question", p_day: day, p_slot: "q", p_body: body });
      vibrate(14);
      refresh(["reveals", "parts", "posts"], 0);
    });
    setBusy(false);
  };
  const seated = (seat: string | null | undefined) => s.members.find((m) => String(m.seat) === seat);
  const same = st === "open" && !!mine && (q.kind === "who" ? mine === theirs : mine.trim().toLowerCase() === theirs?.trim().toLowerCase());
  // Each of them says their own answer out loud.
  const answer = (body: string | null | undefined, role: "groom" | "bride", mineSide: boolean) => {
    const picked = q.kind === "who" ? seated(body) : undefined;
    return (
      <div className="u-says" data-me={mineSide}>
        <Bean role={role} face={same ? "love" : "happy"} look={mineSide ? -3 : 3} touch act={{ key: 1, do: "hop" }} />
        <div className={`u-saying u-pop u-${role === "bride" ? "sun" : "blue"}`}>
          {picked ? <><Bean role={picked.role} face="calm" size={58} bust /><b className="u-h">{picked.name}</b></> : <p>{body}</p>}
        </div>
      </div>
    );
  };
  return (
    <Over title={w("q.title")} tone="u-coral" onClose={close}>
      <div className="u-ask">
        <p className="u-big" style={{ fontSize: "calc(clamp(2.25rem, 11vw, 3rem) * var(--zh))", lineHeight: 1.05, letterSpacing: lang === "ar" ? 0 : undefined, textWrap: "balance" }}>{questionText(q, lang)}</p>
        {st === "open" ? (
          <div className="u-answers">
            {answer(theirs, theirRole, false)}
            {answer(mine, myRole, true)}
            <p className="u-h" style={{ textAlign: "center" }}>{same ? w("q.same") : q.kind === "who" ? w("q.differ") : ""}</p>
          </div>
        ) : (
          <>
            {(st === "theirs" || st === "mine") && <p style={{ fontWeight: 700, fontSize: "calc(1.1875rem * var(--zb))" }}>{st === "theirs" ? wt("q.theirs") : w("q.sealed")}</p>}
            {q.kind === "who" ? (
              <div className="u-who">
                {[them, me].map((m) => m && (
                  <button key={m.user_id} disabled={busy} data-role={m.role} aria-pressed={mine === String(m.seat)} onClick={() => void put(String(m.seat))}>
                    <Bean role={m.role} face={mine === String(m.seat) ? "laugh" : "look"} look={m === them ? 3 : -3} />
                    <b className="u-h">{m.name}</b>
                  </button>
                ))}
              </div>
            ) : (
              <>
                <div className="u-duoart"><Bean role={theirRole} face={st === "theirs" ? "wink" : "look"} look={3} /><Bean role={myRole} face={st === "mine" ? "happy" : "look"} look={-3} /></div>
                <div className="u-stack">
                  <textarea className="u-field" style={{ background: "var(--u-paper)" }} maxLength={300} value={text} placeholder={mine ?? w("q.write")} aria-label={w("q.write")} onChange={(e) => setText(e.target.value)} />
                  <button className="u-btn" disabled={busy || !text.trim()} onClick={() => void put(text.trim()).then(() => setText(""))}>{st === "theirs" ? w("q.lift") : w("q.seal")}</button>
                </div>
              </>
            )}
          </>
        )}
      </div>
    </Over>
  );
}

const METRICS: Metric[] = ["steps", "sleep", "water"];
const STAKES = ["stake.dinner", "stake.dishes", "stake.movie", "stake.dance"] as const;
/** Stakes are stored by key, so each reads it in their own language. */
export const stakeText = (us: Us, stake: string) => {
  const k = STAKES.find((x) => x === stake);
  return k ? us.w(k) : stake;
};

function DuelOver({ us, close }: { us: Us; close: () => void }) {
  const { s, w, wt, today, theirRole, myRole, tryIt } = us;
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
  const score = duel?.accepted_at ? duelScore(duel, s.duelDays, s.me, today) : null;
  const past = s.duels.filter((d) => d.closed_at).slice(0, 8);
  const own = !STAKES.some((x) => x === stake);
  return (
    <Over title={w("duel")} tone="u-skybg" onClose={close}>
      <div style={{ padding: "0.75rem 1.25rem 2.5rem", flex: 1 }} className="u-stack">
        {!duel ? (
          <>
            <div style={{ display: "flex", justifyContent: "center", gap: 8 }}><Bean role={theirRole} face="grumpy" look={3} size={104} touch /><Bean role={myRole} face="strong" size={104} touch /></div>
            <div>
              <span className="u-label">{w("duel.metric")}</span>
              <div className="u-chips">{METRICS.map((m) => <button key={m} className="u-chip u-paperchip" aria-pressed={m === metric} onClick={() => setMetric(m)}>{w(`m.${m}`)}</button>)}</div>
            </div>
            <div>
              <span className="u-label">{w("duel.stake")}</span>
              <div className="u-chips">
                {STAKES.map((k) => <button key={k} className="u-chip u-paperchip" aria-pressed={k === stake} onClick={() => setStake(k)}>{w(k)}</button>)}
                <button className="u-chip u-paperchip" aria-pressed={own} onClick={() => setStake("")}>{w("stake.own")}</button>
              </div>
              {own && <input className="u-field" style={{ background: "var(--u-paper)", marginTop: 10 }} maxLength={80} value={stake} aria-label={w("stake.own")} placeholder={w("stake.own")} onChange={(e) => setStake(e.target.value)} />}
            </div>
            <button className="u-btn" disabled={busy || !stake.trim()} onClick={() => void act(() => rpc("duel_ask", { p_metric: metric, p_stake: stake, p_starts: today }))}>{w("duel.ask")}</button>
            <p className="u-quiet">{wt("duel.shares", { metric: w(`m.${metric}`) })}</p>
          </>
        ) : !score ? (
          <>
            <div style={{ display: "grid", justifyItems: "center" }}><Bean role={duel.asked_by === s.me ? myRole : theirRole} face="strong" size={150} touch /></div>
            <p className="u-h" style={{ textAlign: "center" }}>{duel.asked_by === s.me ? w("duel.sent") : wt("duel.asks")}</p>
            <p style={{ textAlign: "center", fontWeight: 700, fontSize: "calc(1.25rem * var(--zh))" }}>{w(`m.${duel.metric}`)} · {w("duel.stake")} {stakeText(us, duel.stake)}</p>
            {duel.asked_by !== s.me && (
              <>
                <button className="u-btn" disabled={busy} onClick={() => void act(() => rpc("duel_answer", { p_id: duel.id, p_yes: true }))}>{w("duel.yes")}</button>
                <p className="u-quiet">{wt("duel.shares", { metric: w(`m.${duel.metric}`) })}</p>
              </>
            )}
            <button className="u-btn u-btn-soft" disabled={busy} onClick={() => void act(() => rpc("duel_answer", { p_id: duel.id, p_yes: false }), close)}>{duel.asked_by === s.me ? w("cancel") : w("duel.no")}</button>
          </>
        ) : (
          <DuelBoard us={us} id={duel.id} />
        )}
        {past.length > 0 && (
          <section className="u-section">
            <h2 className="u-h2">{w("duel.past")}</h2>
            {past.map((d) => {
              const winner = s.members.find((m) => m.user_id === d.winner);
              return (
                <div key={d.id} className="u-row">
                  {winner ? <Bean role={winner.role} face="laugh" size={44} bust /> : <span style={{ width: 44 }} />}
                  <span className="u-grow" style={{ fontWeight: 700 }}>{w(`m.${d.metric}`)}<span className="u-quiet" style={{ display: "block", fontWeight: 500 }}>{w("duel.stake")} {stakeText(us, d.stake)}</span></span>
                  <span className="u-quiet">{formatDay(d.starts, { day: "numeric", month: "short" })}</span>
                </div>
              );
            })}
          </section>
        )}
      </div>
    </Over>
  );
}

function DuelBoard({ us, id }: { us: Us; id: string }) {
  const { s, w, wt, today, theirRole, myRole } = us;
  const d = s.duels.find((x) => x.id === id)!;
  const sc = duelScore(d, s.duelDays, s.me, today);
  const days = s.duelDays.filter((x) => x.duel_id === id);
  const list = [...Array(7)].map((_, i) => addDays(d.starts, i));
  const top = Math.max(1, ...days.map((x) => x.value));
  const col = (r: string) => `var(--u-${r === "bride" ? "sun" : "blue-body"})`;
  return (
    <>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", textAlign: "center", justifyItems: "center" }}>
        <Bean role={theirRole} face={sc.pull < 0 ? "laugh" : sc.pull > 0 ? "grumpy" : "calm"} size={104} touch act={{ key: 1, do: "hop" }} />
        <Bean role={myRole} face={sc.pull > 0 ? "laugh" : sc.pull < 0 ? "grumpy" : "calm"} size={104} touch act={{ key: 1, do: "hop" }} />
        <Count className="u-big u-num" style={{ fontSize: "calc(2.25rem * var(--zh))", marginTop: 8 }} n={sc.theirs} show={(n) => amount(d.metric, n)} />
        <Count className="u-big u-num" style={{ fontSize: "calc(2.25rem * var(--zh))", marginTop: 8 }} n={sc.mine} show={(n) => amount(d.metric, n)} />
      </div>
      <p className="u-h2" style={{ textAlign: "center" }}>{sc.ended ? w("duel.count") : sc.mine === sc.theirs ? w("duel.level") : sc.mine > sc.theirs ? w("duel.ahead") : w("duel.behind")}</p>
      <div style={{ background: "var(--u-paper)", borderRadius: 30, padding: "1.125rem 1.25rem" }}>
        <p style={{ fontWeight: 700, display: "flex", gap: 12 }}><span className="u-grow">{w("duel.stake")} {stakeText(us, d.stake)}</span><span className="u-quiet">{sc.ended ? "" : sc.left === 1 ? w("duel.last") : w("duel.left", { n: sc.left })}</span></p>
        <div style={{ display: "grid", gridTemplateColumns: `repeat(7, 1fr)`, gap: 8, alignItems: "end", marginTop: 14 }}>
          {list.map((day) => {
            const v = (mine: boolean) => days.find((x) => x.day === day && (x.user_id === s.me) === mine)?.value ?? 0;
            return (
              <div key={day} style={{ display: "grid", gap: 6 }}>
                <div style={{ display: "flex", gap: 3, alignItems: "end", height: 98 }}>
                  <i style={{ flex: 1, height: `${Math.max(7, (100 * v(false)) / top)}%`, background: v(false) ? col(theirRole) : "var(--u-mist)", borderRadius: 7 }} className="u-col u-live" />
                  <i style={{ flex: 1, height: `${Math.max(7, (100 * v(true)) / top)}%`, background: v(true) ? col(myRole) : "var(--u-mist)", borderRadius: 7 }} className="u-col u-live" />
                </div>
                <span className="u-quiet" style={{ textAlign: "center", fontSize: "calc(0.875rem * var(--zb))", fontWeight: 600 }}>{formatDay(day, { weekday: "narrow" })}</span>
              </div>
            );
          })}
        </div>
      </div>
      <p className="u-quiet">{wt("duel.shares", { metric: w(`m.${d.metric}`) })}</p>
    </>
  );
}

function Goals({ us, close }: { us: Us; close: () => void }) {
  const { s, w, tryIt } = us;
  const [title, setTitle] = useState("");
  const [target, setTarget] = useState("");
  const [unit, setUnit] = useState("");
  const [ready, setReady] = useState<(typeof GOALS)[number] | null>(null);
  const name = ready?.title ?? title.trim();
  const [adding, setAdding] = useState(!s.goals.length);
  const [sure, setSure] = useState<string | null>(null);
  const n = Math.round(Number(target.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 1632))));
  const add = (goal: string, by: number) =>
    void tryIt(async () => {
      await rpc("goal_add", { p_id: crypto.randomUUID(), p_goal: goal, p_amount: by });
      vibrate(10);
      refresh(["adds", "goals", "posts"], 0);
    });
  const open = s.goals.filter((g) => !g.done_at);
  const done = s.goals.filter((g) => g.done_at);
  return (
    <Over title={w("goals")} onClose={close}>
      <div className="u-stack" style={{ padding: "0.75rem 1.25rem 2.5rem" }}>
        {open.map((g) => {
          const sum = goalSum(g, s.adds, s.me);
          const step = g.target >= 100 ? 10 : g.target >= 20 ? 5 : 1;
          return (
            <div key={g.id} className="u-mist" style={{ borderRadius: 30, padding: "1.125rem 1.25rem" }}>
              <div style={{ display: "flex", gap: 12, alignItems: "baseline" }}><h2 className="u-h2 u-grow">{goalText(us, g.title)}</h2><b className="u-num"><bdi dir="ltr">{sum.mine + sum.theirs} / {g.target}</bdi> {goalText(us, g.unit)}</b></div>
              <div className="u-bar" style={{ margin: "12px 0 14px", background: "var(--u-paper)" }} aria-hidden>
                <i style={{ width: `${(100 * Math.max(0, sum.theirs)) / g.target}%`, background: us.theirRole === "bride" ? "var(--u-sun)" : "var(--u-blue-body)" }} />
                <i style={{ width: `${(100 * Math.max(0, sum.mine)) / g.target}%`, background: us.myRole === "bride" ? "var(--u-sun)" : "var(--u-blue-body)" }} />
              </div>
              <div style={{ display: "flex", gap: 8 }}>
                {[...new Set([1, step])].map((x) => <button key={x} className="u-btn u-btn-sm" onClick={() => add(g.id, x)}><bdi>+{x}</bdi></button>)}
                {sum.mine > 0 && <button className="u-btn u-btn-sm u-paperchip" onClick={() => add(g.id, -1)}><bdi>−1</bdi></button>}
                <span className="u-grow" />
                <button className="u-round" aria-label={w("goal.drop")} onClick={() => (sure === g.id ? void tryIt(async () => { await rpc("goal_drop", { p_goal: g.id }); refresh(["goals"], 0); }) : setSure(g.id))}>
                  {sure === g.id ? <span style={{ fontWeight: 800, color: "var(--u-coral)" }}>{w("delete")}</span> : <Icon name="trash" className="size-5" />}
                </button>
              </div>
            </div>
          );
        })}
        {adding ? (
          <form className="u-stack" onSubmit={(e) => { e.preventDefault(); if (name && n > 0) void tryIt(async () => { await rpc("goal_new", { p_title: name, p_target: n, p_unit: ready?.unit ?? unit.trim() }); refresh(["goals"], 0); setTitle(""); setTarget(""); setUnit(""); setReady(null); setAdding(false); }); }}>
            <div>
              <span className="u-label">{w("goal.what")}</span>
              <div className="u-chips">
                {GOALS.map((x) => <button key={x.title} type="button" className="u-chip" aria-pressed={ready === x} onClick={() => { setReady(x); setTarget(String(x.target)); }}>{w(x.title)}</button>)}
                <button type="button" className="u-chip" aria-pressed={!ready} onClick={() => { setReady(null); setTarget(""); }}>{w("goal.own")}</button>
              </div>
              {!ready && <input className="u-field" style={{ marginTop: 10 }} maxLength={60} value={title} aria-label={w("goal.what")} onChange={(e) => setTitle(e.target.value)} />}
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
              <label><span className="u-label">{w("goal.target")}</span><input className="u-field" inputMode="numeric" maxLength={6} value={target} placeholder="100" onChange={(e) => setTarget(e.target.value)} /></label>
              <label><span className="u-label">{w("goal.unit")}</span><input className="u-field" maxLength={16} readOnly={!!ready} value={ready ? w(ready.unit) : unit} placeholder={w("unit.km")} onChange={(e) => setUnit(e.target.value)} /></label>
            </div>
            <button className="u-btn" disabled={!name || !(n > 0 && n <= 1_000_000)}>{w("goal.new")}</button>
          </form>
        ) : <button className="u-btn u-btn-soft" onClick={() => setAdding(true)}>{w("goal.new")}</button>}
        {done.map((g) => <div key={g.id} className="u-row"><Icon name="check" className="size-6" /><span className="u-grow" style={{ fontWeight: 700 }}>{goalText(us, g.title)}</span><span className="u-quiet">{w("goal.done")}</span></div>)}
      </div>
    </Over>
  );
}

/** One switch per number. Off is the start, and turning one off takes back the days already shown. */
export function ShareList({ us }: { us: Us }) {
  const { w, tryIt, me } = us;
  const [mine, setMine] = useState<Partial<Record<ShareKey, true>>>(me?.share ?? {});
  const flip = (k: ShareKey) => {
    const next = { ...mine };
    if (next[k]) delete next[k];
    else next[k] = true;
    setMine(next);
    void tryIt(async () => {
      await rpc("me_set", { p: { share: next } });
      refresh(["members", "days"], 0);
      const { shareNow } = await import("@/lib/duo/share");
      await shareNow(true, next);
    }).then((ok) => !ok && setMine(peekDuo().members.find((m) => m.user_id === me?.user_id)?.share ?? {}));
  };
  return (
    <div>
      <p className="u-quiet" style={{ marginBottom: 8 }}>{w("me.private")}</p>
      {SHARE_KEYS.map((k) => (
        <button key={k} role="switch" aria-checked={!!mine[k]} className="u-row" onClick={() => flip(k)}>
          <span className="u-grow" style={{ fontWeight: 700, textTransform: "capitalize" }}>{w(`m.${k}`)}</span>
          <span className="u-switch" data-on={!!mine[k]} />
        </button>
      ))}
    </div>
  );
}
