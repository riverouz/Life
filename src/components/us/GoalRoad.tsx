"use client";
import { useEffect, useState } from "react";
import { numberShows, unitFor } from "@/lib/i18n";
import { useDraft } from "@/lib/drafts";
import { rpc } from "@/lib/duo/client";
import { ROAD, walked } from "@/lib/duo/road";
import { goalSteps, goalSum } from "@/lib/duo/rules";
import { post, refresh } from "@/lib/duo/store";
import type { Goal } from "@/lib/duo/types";
import { newStamp } from "@/lib/duo/stamps";
import { burst } from "@/lib/burst";
import { holdStill } from "@/lib/feel";
import { usePrefs } from "@/lib/hooks";
import { readNum } from "@/lib/num";
import { toast } from "@/lib/toast";
import { vibrate } from "../ui";
import { Icon, type IconName } from "../Icon";
import { nextTabId } from "../Segments";
import { Bean } from "./Bean";
import { addToGoal, Fill, useFill } from "./GoalCard";
import { GOALS, goalText } from "./goals";
import { Count, Over } from "./parts";
import { StampPage, useStamps } from "./Stamp";
import type { Us } from "./useUs";

const ART: Record<(typeof GOALS)[number]["title"], { icon: IconName; tone: string }> = {
  "goal.walk": { icon: "steps", tone: "u-skybg" }, "goal.cook": { icon: "fork", tone: "u-coral" }, "goal.read": { icon: "book", tone: "u-sun" }, "goal.train": { icon: "dumbbell", tone: "u-blue" },
};

/** One goal at a time, as a road the two of them walk together, with the arch at the end of it. One that was reached is a stamp, and those live in the album. */
export function Goals({ us, id, close }: { us: Us; id?: string; close: () => void }) {
  const { s, w, today } = us;
  const all = s.goals.filter((g) => !g.done_at), seen = usePrefs().seen, news = newStamp(useStamps(us), seen, today)?.goal.id;
  // What this was opened for, else a stamp that nobody here has looked at, else the newest road.
  const [first] = useState(() => id ?? news ?? all[0]?.id ?? null);
  const [picked, setPicked] = useState<string | null>(first);
  const [stamp, setStamp] = useState<{ id: string; land: boolean } | null>(() => (first && s.goals.some((g) => g.id === first && g.done_at) ? { id: first, land: first === news } : null));
  // Nothing to show yet isn't the same as wanting a new one: the rows may still be on their way.
  const [adding, setAdding] = useState<boolean | "none">(first ? false : "none");
  const g = s.goals.find((x) => x.id === picked) ?? all[0];
  const fill = useFill(all, us);
  // The last step, by either of them, while this road is on the screen: they arrive first, and then the stamp comes down.
  // Opened from a notification, this phone hears of it a moment after the page is up, so a new stamp comes down over another road as well.
  const here = !!g?.done_at, there = stamp || adding === true ? null : here ? g.id : id ? null : news ?? null;
  useEffect(() => {
    if (!there) return;
    const t = setTimeout(() => setStamp({ id: there, land: true }), !here ? 250 : holdStill() ? 500 : 1500);
    return () => clearTimeout(t);
  }, [there, here]);
  const reached = stamp && s.goals.find((x) => x.id === stamp.id);
  if (reached) return <StampPage us={us} g={reached} land={stamp.land} close={close} again={(to) => { setPicked(to); setStamp(null); }} />;
  if (adding || !g) return <NewGoal us={us} close={() => (all.length ? setAdding(false) : close())} then={() => { setPicked(null); setAdding(false); }} />;
  return (
    <Over title={w("goals")} tone="u-skybg" onClose={close} right={<button data-paper className="u-round u-paperchip" aria-label={w("goal.new")} onClick={() => setAdding(true)}><Icon name="plus" className="size-6" /></button>}>
      {all.length > 1 && (
        <div
          className="u p-tabs no-scrollbar g-goals"
          role="tablist"
          onKeyDown={(e) => {
            const next = nextTabId(all.map((x) => x.id), g.id, e.key, us.dir === "rtl");
            if (!next) return;
            e.preventDefault();
            vibrate("tick");
            setPicked(next);
            const btn = e.currentTarget.querySelector<HTMLButtonElement>(`[data-tab="${next}"]`);
            btn?.scrollIntoView({ block: "nearest", inline: "center" });
            btn?.focus();
          }}
        >
          {all.map((x) => <button key={x.id} data-tab={x.id} data-paper role="tab" aria-selected={x.id === g.id} className="u-chip" onClick={(e) => { e.currentTarget.scrollIntoView({ block: "nearest", inline: "center" }); setPicked(x.id); }}><bdi>{goalText(us, x.title)}</bdi></button>)}
        </div>
      )}
      <Road key={g.id} us={us} g={g} fill={fill(g)} />
    </Over>
  );
}

function Road({ us, g, fill }: { us: Us; g: Goal; fill: number }) {
  const { s, w, myRole, theirRole, tryIt, lang } = us;
  const [sure, setSure] = useState(false);
  const [shared, setShared] = useState(false);
  useEffect(() => {
    if (!sure) return;
    const id = window.setTimeout(() => setSure(false), 3500);
    return () => window.clearTimeout(id);
  }, [sure]);
  const sum = goalSum(g, s.adds, s.me);
  const done = !!g.done_at || sum.share >= 1;
  // They set off a little way up, clear of the buttons: two rows of them when the watch has something to add.
  const from = fill > 0 ? 0.4 : 0.26;
  const here = walked(done ? 1 : from + (1 - from) * sum.share);
  const left = Math.max(0, g.target - sum.mine - sum.theirs);
  const steps = goalSteps(g.target);
  // Undo takes back what I added last, as long as it's still there to take.
  const last = s.adds.filter((a) => a.goal_id === g.id && a.user_id === s.me).sort((a, b) => b.at.localeCompare(a.at))[0]?.amount ?? 0;
  const back = Math.min(sum.mine, last > 0 ? last : steps[0]);
  const both = Math.max(1, Math.max(0, sum.mine) + Math.max(0, sum.theirs));
  const ink = (r: string) => (r === "bride" ? "var(--u-sun)" : "var(--u-blue-body)");
  const add = (by: number) => addToGoal(g.id, by);
  const shareGoal = () => {
    if (shared) return;
    const total = Math.max(0, sum.mine) + Math.max(0, sum.theirs);
    const body = `🎯 ${goalText(us, g.title)}: ${total.toLocaleString("en-US")} / ${g.target.toLocaleString("en-US")} ${goalText(us, g.unit)}`;
    setShared(true);
    vibrate("done");
    toast("💬", lang === "ar" ? "انرسلت للشات" : "Shared to chat");
    void post({ kind: "text", body }).catch(() => setShared(false));
  };
  // Walking, they stand side by side on the road; the arch is wide enough for both.
  const x = Math.max(112, Math.min(266, here.x));
  return (
    <div className="r-field">
      <div className="r-say">
        {done ? <b className="u-big">{w("goal.done")}</b> : <b className="u-big u-num" style={{ "--n": left.toLocaleString("en-US").length } as React.CSSProperties}>{numberShows(left, us.lang) && <><Count n={left} /> </>}<small><bdi>{unitFor(left, goalText(us, g.unit), us.lang)}</bdi></small></b>}
        <p className="u-h2"><bdi>{goalText(us, g.title)}</bdi></p>
        {s.phase === "paired" && (
          <div style={{ display: "flex", justifyContent: "center", marginTop: "0.35rem" }}>
            <button type="button" className="st-chip-btn" data-paper disabled={shared} onClick={shareGoal}>
              {shared ? (lang === "ar" ? "انرسلت للشات ✓" : "Shared ✓") : (lang === "ar" ? "💬 شارك الهدف" : "💬 Share goal")}
            </button>
          </div>
        )}
      </div>
      <div className="r-land">
        <svg viewBox="0 0 384 470" preserveAspectRatio="xMidYMax slice" aria-hidden>
          <path d="M0 110Q90 54 200 88T384 64V470H0Z" fill="var(--u-grass-2)" />
          <path d="M0 244Q140 184 384 230V470H0Z" fill="var(--u-grass)" />
          <path d={ROAD} fill="none" stroke="var(--r-road)" strokeWidth={38} strokeLinecap="round" strokeLinejoin="round" />
          {(sum.mine > 0 || sum.theirs > 0 || done) && (
            <>
              <path d={here.path} fill="none" stroke={ink(theirRole)} strokeWidth={24} strokeLinecap="round" strokeLinejoin="round" />
              <path d={here.path} fill="none" stroke={ink(myRole)} strokeWidth={24 * (Math.max(0, sum.mine) / both)} strokeLinecap="round" strokeLinejoin="round" />
            </>
          )}
          <g transform="translate(192 100)"><path d="M-34 0V-44a34 34 0 0 1 68 0V0" fill="none" stroke="var(--r-road)" strokeWidth={10} strokeLinecap="round" />{[[-32, -58], [-18, -74], [2, -79], [22, -71], [33, -56]].map(([a, b], i) => <circle key={a} cx={a} cy={b} r={9} fill={i % 2 ? "#ffd1c2" : "#ff8a6b"} />)}</g>
          <foreignObject x={x - 76} y={here.y - 92} width={152} height={104} style={{ overflow: "visible" }}>
            <div className="r-two" dir="ltr">
              <Bean role={us.dir === "rtl" ? myRole : theirRole} face={done ? "love" : "happy"} touch act={{ key: sum.mine + sum.theirs, do: done ? "party" : "hop" }} />
              <Bean role={us.dir === "rtl" ? theirRole : myRole} face={done ? "love" : "laugh"} touch act={{ key: sum.mine + sum.theirs, do: "hop" }} />
            </div>
          </foreignObject>
        </svg>
        <button data-paper className="u-round u-paperchip r-drop" data-sure={sure || undefined} aria-label={w("goal.drop")} onClick={() => (sure ? void tryIt(async () => { await rpc("goal_drop", { p_goal: g.id }); refresh(["goals"], 0); }) : setSure(true))}>{sure ? <b>{w("delete")}</b> : <Icon name="trash" className="size-6" />}</button>
        <div className="r-each">
          <span><i style={{ background: ink(theirRole) }} /><b className="u-num">{sum.theirs.toLocaleString("en-US")}</b></span>
          <span><i style={{ background: ink(myRole) }} /><b className="u-num">{sum.mine.toLocaleString("en-US")}</b></span>
        </div>
      </div>
      <div className="r-add">
        {!done && fill > 0 && <Fill us={us} g={g} n={fill} />}
        {!done && steps.map((n) => <button key={n} data-paper className={`u-btn ${fill > 0 ? "u-paperchip" : myRole === "bride" ? "u-btn-sun" : "u-btn-blue"}`} onClick={(e) => { burst(e.currentTarget, myRole, 10); add(n); }}><bdi dir="ltr">+{n.toLocaleString("en-US")}</bdi></button>)}
        {!done && sum.mine > 0 && <button data-paper className="u-round u-paperchip" aria-label={`−${back}`} onClick={() => add(-back)}><Icon name="undo" className="size-6" /></button>}
      </div>
    </div>
  );
}

function NewGoal({ us, close, then }: { us: Us; close: () => void; then: () => void }) {
  const { w, tryIt, myRole } = us;
  const [title, setTitle] = useDraft("goal");
  const [target, setTarget] = useDraft("goal-target");
  const [unit, setUnit] = useDraft("goal-unit");
  const [ready, setReady] = useState<(typeof GOALS)[number] | "own" | null>(null);
  const known = ready && ready !== "own" ? ready : null;
  const name = known?.title ?? title.trim();
  const rawN = readNum(target);
  const n = Number.isFinite(rawN) ? Math.round(rawN) : 0;
  const jump = known ? (known.target >= 100 ? 50 : 5) : 5;
  return (
    <Over title={w("goal.new")} onClose={close}>
      <form className="r-new" onSubmit={(e) => {
        e.preventDefault();
        if (name && n > 0) void tryIt(async () => { await rpc("goal_new", { p_title: name, p_target: n, p_unit: known?.unit ?? unit.trim() }); refresh(["goals"], 0); setTitle(""); setTarget(""); setUnit(""); then(); });
      }}>
        <h2 className="u-h">{w("goal.what")}</h2>
        <div className="r-kinds" role="radiogroup" aria-label={w("goal.what")}>
          {GOALS.map((x) => <button key={x.title} data-paper type="button" role="radio" aria-checked={ready === x} className={ART[x.title].tone} onClick={() => { vibrate("tick"); setReady(x); setTarget(String(x.target)); }}><Icon name={ART[x.title].icon} className="size-9" /><b>{w(x.title)}</b></button>)}
          <button data-paper type="button" role="radio" aria-checked={ready === "own"} className="u-mist r-own" onClick={() => { vibrate("tick"); setReady("own"); setTarget(""); }}><Icon name="pen" className="size-6" /><b>{w("goal.own")}</b></button>
        </div>
        {ready === "own" && <input className="u-field" autoFocus maxLength={60} value={title} aria-label={w("goal.what")} placeholder={w("goal.what")} onChange={(e) => setTitle(e.target.value)} />}
        {ready && (
          <div className="r-much">
            {known && <button data-paper type="button" className="u-round u-mist" aria-label={`−${jump}`} onClick={() => setTarget(String(Math.max(jump, (n || 0) - jump)))}><Icon name="minus" className="size-7" /></button>}
            <label><input className="u-big u-num" inputMode="numeric" maxLength={6} value={target} placeholder="100" aria-label={w("goal.target")} onChange={(e) => setTarget(e.target.value)} />{known ? <b>{w(known.unit)}</b> : <input className="u-field" maxLength={16} value={unit} placeholder={w("goal.unit")} aria-label={w("goal.unit")} onChange={(e) => setUnit(e.target.value)} />}</label>
            {known && <button data-paper type="button" className="u-round u-mist" aria-label={`+${jump}`} onClick={() => setTarget(String((n || 0) + jump))}><Icon name="plus" className="size-7" /></button>}
          </div>
        )}
        <button data-paper className={`u-btn ${myRole === "bride" ? "u-btn-sun" : "u-btn-blue"}`} disabled={!name || !(n > 0 && n <= 1_000_000)}>{w("goal.new")}</button>
      </form>
    </Over>
  );
}
