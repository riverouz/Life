"use client";
import { memo, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { burst } from "@/lib/burst";
import { DEFAULT_TZ, formatDay } from "@/lib/dates";
import { rpc } from "@/lib/duo/client";
import { show } from "@/lib/duo/overlay";
import { goalSum } from "@/lib/duo/rules";
import { edge, lookOfGoal, newStamp, stampDays, stampId, stampsOf, toneOfGoal, type Stamp, type StampLook } from "@/lib/duo/stamps";
import { peekDuo, post, refresh, subscribeDuo } from "@/lib/duo/store";
import type { Goal } from "@/lib/duo/types";
import { markSeen } from "@/lib/entries";
import { holdStill } from "@/lib/feel";
import { usePrefs, usePrefsRead, useSettings } from "@/lib/hooks";
import { unitFor } from "@/lib/i18n";
import { toast } from "@/lib/toast";
import { Icon } from "../Icon";
import { vibrate } from "../ui";
import { Bean, BeanShape, type Face } from "./Bean";
import { goalText } from "./goals";
import { Over } from "./parts";
import type { Us } from "./useUs";

/** Formats a bilingual chat highlight celebrating an earned goal stamp. */
export function formatStampShare(opts: {
  title: string;
  target: number;
  unitLabel: string;
  days: number;
  mine?: number;
  theirs?: number;
  partnerName?: string;
  lang: "en" | "ar";
}): string {
  const { title, target, unitLabel, days, mine, theirs, partnerName, lang } = opts;
  const amt = `${target.toLocaleString("en-US")} ${unitLabel}`.trim();
  const split =
    mine !== undefined && theirs !== undefined
      ? lang === "ar"
        ? ` (${partnerName || "الشريك"}: ${theirs.toLocaleString("en-US")} · أنا: ${mine.toLocaleString("en-US")})`
        : ` (${partnerName || "Partner"}: ${theirs.toLocaleString("en-US")} · Me: ${mine.toLocaleString("en-US")})`
      : "";
  return lang === "ar"
    ? `🏅 ختمنا هدفنا "${title}" — ${amt} خلال ${days} يوم!${split}`
    : `🏅 Stamp earned: "${title}" — ${amt} in ${days}d!${split}`;
}

/** Every stamp of theirs, the newest first. */
export function useStamps(us: Us): Stamp[] {
  const tz = useSettings()?.timezone ?? DEFAULT_TZ;
  return stampsOf(us.s.goals, tz);
}

// ------------------------------------------------------------------ the drawing: 120 by 150, paper round a picture
const W = 120, H = 150, INK = "#1b2445", EDGE = edge(W, H);
const SKY: Record<StampLook, string> = { walk: "#cfe8fb", cook: "#ffd2c5", read: "#ffe08a", train: "#c4d6ff", own: "#dcd6ff" };
const OWN = ["#dcd6ff", "#cdebd3", "#ffd9e4"];
const HILL: Record<StampLook, string> = { walk: "#8fd0a0", cook: "#ff9d82", read: "#ffc531", train: "#7da2f7", own: "#a79bf2" };
const OWNHILL = ["#a79bf2", "#7cc48f", "#ff9db8"];
const BARE = {};

function Two({ y, faces, gap = 22, k = 0.4 }: { y: number; faces: [Face, Face]; gap?: number; k?: number }) {
  return <>{(["bride", "groom"] as const).map((r, i) => <g key={r} transform={`translate(${60 + (i ? gap : -gap)} ${y}) scale(${k})`}><BeanShape role={r} face={faces[i]} look={i ? -3 : 3} wear={BARE} /></g>)}</>;
}
const SCENE: Record<StampLook, ReactNode> = {
  walk: <>
    <path d="M52 141C40 126 84 116 70 100 60 90 58 84 66 78" stroke="#fff" strokeWidth={13} strokeLinecap="round" fill="none" />
    <path d="M57 78V67a9.500 9.500 0 0 1 19 0V78" stroke="#fff" strokeWidth={3.500} fill="none" strokeLinecap="round" /><g fill="#ff8a6b"><circle cx={57.500} cy={63} r={2.800} /><circle cx={66.500} cy={57.500} r={2.800} /><circle cx={75.500} cy={63} r={2.800} /></g>
    <Two y={136} gap={25} faces={["laugh", "happy"]} />
  </>,
  cook: <>
    <Two y={124} gap={27} k={0.42} faces={["yum", "yum"]} />
    <path d="M40 108H80V130a8 8 0 0 1-8 8H48a8 8 0 0 1-8-8Z" fill="#46558f" /><path d="M33 117h7M80 117h7" stroke="#2c3866" strokeWidth={5.500} strokeLinecap="round" /><path d="M40 121H80V126H40Z" fill="#5d6fb3" />
    <path d="M38 107a22 12 0 0 1 44 0Z" fill="#ffc531" /><rect x={36} y={104.500} width={48} height={5.500} rx={2.750} fill="#f0a500" /><circle cx={60} cy={93} r={3.600} fill="#46558f" />
    <g stroke="#fff" strokeWidth={3} strokeLinecap="round" fill="none"><path d="M54 84q-4-5 0-10t0-10M66 84q-4-5 0-10t0-10" /></g>
  </>,
  read: <>
    <Two y={120} gap={20} k={0.42} faces={["happy", "look"]} />
    <path d="M60 113C50 105 38 104 25 106V134C38 132 50 133 60 140 70 133 82 132 95 134V106C82 104 70 105 60 113Z" fill="#fff" /><path d="M60 113V140" stroke="#ff8a6b" strokeWidth={3} strokeLinecap="round" />
    <path d="M33 114q10-1 19 4M33 121q10-1 19 4M87 114q-10-1-19 4M87 121q-10-1-19 4" stroke="#c9d3ea" strokeWidth={2.600} strokeLinecap="round" fill="none" />
  </>,
  train: <>
    <Two y={136} gap={20} k={0.42} faces={["strong", "strong"]} />
    <path d="M24 72H96" stroke={INK} strokeWidth={4} strokeLinecap="round" /><g fill="#ff8a6b"><rect x={27} y={59} width={8} height={26} rx={4} /><rect x={85} y={59} width={8} height={26} rx={4} /></g><g fill="#d8402f"><rect x={20} y={63} width={7} height={18} rx={3.500} /><rect x={93} y={63} width={7} height={18} rx={3.500} /></g>
  </>,
  own: <>
    <path d="M60 104V60" stroke={INK} strokeWidth={3.600} strokeLinecap="round" /><path d="M61.500 60H86l-7 7.500 7 7.500H61.500Z" fill="#ff5d4d" />
    <Two y={136} gap={23} k={0.42} faces={["laugh", "laugh"]} />
  </>,
};
const BACK: Record<StampLook, string> = { walk: "M9 88Q40 66 70 78T111 72V141H9Z", cook: "M9 116Q60 108 111 116V141H9Z", read: "M9 112Q60 100 111 112V141H9Z", train: "M9 118Q60 110 111 118V141H9Z", own: "M9 122Q34 92 60 92T111 122V141H9Z" };

/** A stamp for a goal: what they did, how much of it, and the day it was reached as a postmark. */
export const StampArt = memo(function StampArt({ g, day, rtl, size }: { g: Pick<Goal, "id" | "title" | "target">; day?: string; rtl?: boolean; size?: number | string }) {
  const look = lookOfGoal(g), own = toneOfGoal(g), n = g.target.toLocaleString("en-US");
  const at = (x: number) => (rtl ? W - x : x);
  return (
    <svg viewBox={`-1 -1 ${W + 2} ${H + 4}`} width={size} className="st-art" aria-hidden>
      <path d={EDGE} transform="translate(0 2)" fill={INK} opacity={0.14} /><path d={EDGE} fill="#fff" />
      <rect x={9} y={9} width={102} height={132} rx={7} fill={look === "own" ? OWN[own] : SKY[look]} />
      <path d={BACK[look]} fill={look === "own" ? OWNHILL[own] : HILL[look]} />
      {SCENE[look]}
      <path d="M5 141H115V146H5ZM5 5H9V141H5ZM111 5H115V141H111Z" fill="#fff" />
      <text x={at(16)} y={n.length > 5 ? 28 : 36} direction="ltr" textAnchor={rtl ? "end" : "start"} fill={INK} fontWeight={800} fontSize={n.length < 3 ? 29 : n.length < 4 ? 25 : n.length < 6 ? 19 : 15}>{n}</text>
      {day && (
        <g className="st-mark" transform={`translate(${at(88)} 33) rotate(${rtl ? 12 : -12})`}><g>
          <circle r={19} fill="#fff" opacity={0.55} /><circle r={19} fill="none" stroke={INK} strokeWidth={2} /><circle r={15.500} fill="none" stroke={INK} strokeWidth={1} />
          <text textAnchor="middle" y={0.500} direction="ltr" fill={INK} fontWeight={800} fontSize={11}>{`${Number(day.slice(8))}/${Number(day.slice(5, 7))}`}</text><text textAnchor="middle" y={9.500} direction="ltr" fill={INK} fontWeight={700} fontSize={8}>{day.slice(0, 4)}</text>
        </g></g>
      )}
    </svg>
  );
});

/** The place a goal under way has in the album: its stamp takes on colour from the foot up. */
export function StampSpot({ g, share, rtl }: { g: Goal; share: number; rtl?: boolean }) {
  return <span className="st-spot" style={{ "--at": share } as CSSProperties}><StampArt g={g} rtl={rtl} /><span><StampArt g={g} rtl={rtl} /></span></span>;
}

// ------------------------------------------------------------------ in the album
/** The page the stamps are stuck on, and the empty places of the goals still under way. */
export function StampRow({ us, open }: { us: Us; open: (g: Goal) => void }) {
  const { s, w, dir } = us;
  const got = useStamps(us), left = s.goals.filter((g) => !g.done_at);
  if (!got.length && !left.length) return null;
  const rtl = dir === "rtl";
  return (
    <section className="st-page st-paper" data-paper>
      <h2 className="u-h2">{w("stamps")}{got.length > 0 && <b className="u-num">{got.length}</b>}</h2>
      <div className="no-scrollbar">
        {got.map(({ goal, day }) => <button key={goal.id} onClick={() => { vibrate("tap"); open(goal); }}><StampArt g={goal} day={day} rtl={rtl} /><b dir="auto">{goalText(us, goal.title)}</b></button>)}
        {left.map((g) => { const share = goalSum(g, s.adds, s.me).share; return <button key={g.id} data-left onClick={() => { vibrate("tap"); show({ k: "goal", id: g.id }); }} aria-label={`${goalText(us, g.title)}: ${Math.round(share * 100)}%`}><StampSpot g={g} share={share} rtl={rtl} /><b dir="auto">{goalText(us, g.title)}</b></button>; })}
        {!left.length && <button data-left className="st-more" onClick={() => { vibrate("tap"); show({ k: "goal" }); }}><svg viewBox={`-1 -1 ${W + 2} ${H + 4}`} aria-hidden><path d={EDGE} /></svg><Icon name="plus" className="size-8" /><b>{w("goal.new")}</b></button>}
      </div>
    </section>
  );
}

/** On the day it was reached, among what else that day held. */
export function StampLine({ us, g, open }: { us: Us; g: Goal; open: (g: Goal) => void }) {
  return (
    <button className="st-line st-paper" data-paper onClick={() => open(g)}>
      <StampArt g={g} rtl={us.dir === "rtl"} size="4.25rem" /><span className="u-grow"><b className="u-h2" dir="auto">{goalText(us, g.title)}</b><small>{us.w("post.goal")}</small></span>
    </button>
  );
}

/** Waits until a new goal is on this phone, so its road is there to show. Not for ever. */
const arrived = (id: string) => new Promise<void>((done) => {
  const here = () => peekDuo().goals.some((g) => g.id === id);
  if (here()) return done();
  const end = () => { off(); clearTimeout(late); done(); };
  const off = subscribeDuo(() => here() && end()), late = setTimeout(end, 4000);
});

// ------------------------------------------------------------------ one stamp, and the moment it lands
export function StampPage({ us, g, land, close, again: next }: { us: Us; g: Goal; /** Just earned: it is pressed onto the page. */ land?: boolean; close: () => void; /** The same goal was set once more, and is on this phone. */ again: (goal: string) => void }) {
  const { s, w, dir, myRole, theirRole, tryIt, name } = us;
  const tz = useSettings()?.timezone ?? DEFAULT_TZ;
  const [sure, setSure] = useState(false), [busy, setBusy] = useState(false), [shared, setShared] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const [st] = stampsOf([g], tz);
  const sum = goalSum(g, s.adds, s.me), mine = Math.max(0, sum.mine), theirs = Math.max(0, sum.theirs);
  useEffect(() => { void markSeen(stampId(g.id)); }, [g.id]);
  useEffect(() => {
    if (!sure) return;
    const id = window.setTimeout(() => setSure(false), 3500);
    return () => window.clearTimeout(id);
  }, [sure]);
  useEffect(() => {
    if (!land) return;
    const id = setTimeout(() => { vibrate("done"); burst(box.current, myRole, 26, "party"); }, holdStill() ? 0 : 420);
    return () => clearTimeout(id);
  }, [land, myRole]);
  if (!st) return null;
  // Goals from long ago may have more in them than this phone still reads. Then only the whole of it is told.
  const known = mine + theirs >= g.target;
  const unit = (n: number) => unitFor(n, goalText(us, g.unit), us.lang);
  const shareStamp = () => {
    if (shared) return;
    const body = formatStampShare({
      title: goalText(us, g.title),
      target: g.target,
      unitLabel: unit(g.target),
      days: stampDays(st, tz),
      ...(known ? { mine, theirs, partnerName: name } : {}),
      lang: us.lang,
    });
    vibrate("confirm");
    void post({ kind: "text", body });
    setShared(true);
    toast("🏅", us.lang === "ar" ? "انرسل الختم للشات" : "Shared to chat");
  };
  const again = async () => {
    setBusy(true);
    let id = "";
    if (await tryIt(async () => { id = await rpc<string>("goal_new", { p_title: g.title, p_target: g.target, p_unit: g.unit }); })) {
      vibrate("confirm");
      refresh(["goals"], 0);
      await arrived(id);
      next(id);
    } else setBusy(false);
  };
  return (
    <Over title={land ? w("stamp.new") : formatDay(st.day, { day: "numeric", month: "long" })} tone="u-skybg st-over" onClose={close}
      right={!land && <button className="u-round u-paperchip st-drop" data-sure={sure || undefined} aria-label={w("goal.drop")} onClick={() => (sure ? void tryIt(async () => { await rpc("goal_drop", { p_goal: g.id }); refresh(["goals"], 0); close(); }) : setSure(true))}>{sure ? <b>{w("delete")}</b> : <Icon name="trash" className="size-6" />}</button>}>
      <div className="st-scene" data-land={land || undefined}>
        <div ref={box} className="st-big"><StampArt g={g} day={st.day} rtl={dir === "rtl"} /></div>
        <div className="st-two"><Bean role={theirRole} face="love" look={3} size={104} touch act={{ key: g.id, do: ["cheer", "dance"] }} /><Bean role={myRole} face="laugh" look={-3} size={104} touch act={{ key: g.id, do: ["party", "cheer"] }} /></div>
      </div>
      <div className="st-sheet st-paper" data-paper>
        <h2 className="u-h" dir="auto">{goalText(us, g.title)}</h2>
        <p><bdi><b className="u-num" dir="ltr">{g.target.toLocaleString("en-US")}</b> {unit(g.target)}</bdi> <bdi>{w("stamp.days", { n: stampDays(st, tz) })}</bdi></p>
        {known && (
          <div className="st-split" role="img" aria-label={`${name}: ${theirs}, ${w("you")}: ${mine}`}>
            {([[theirRole, theirs], [myRole, mine]] as const).map(([r, n]) => <span key={r} data-role={r} style={{ flexGrow: Math.max(0.24, n / (mine + theirs)) }}><b className="u-num" dir="ltr">{n.toLocaleString("en-US")}</b></span>)}
          </div>
        )}
        <div className="st-foot">
          {s.phase === "paired" && (
            <button type="button" className="st-chip-btn" data-paper disabled={shared} style={{ justifySelf: "center" }} onClick={shareStamp}>
              {shared ? (us.lang === "ar" ? "انرسل للشات ✓" : "Shared ✓") : (us.lang === "ar" ? "💬 شارك الختم" : "💬 Share stamp")}
            </button>
          )}
          {land && <button className={`u-btn ${myRole === "bride" ? "u-btn-sun" : "u-btn-blue"}`} onClick={() => { vibrate("tap"); show({ k: "album" }); }}>{w("stamp.album")}</button>}
          <button className="u-btn u-btn-soft" disabled={busy} onClick={() => void again()}><Icon name="repeat" className="size-6" />{w("stamp.again")}</button>
        </div>
      </div>
    </Over>
  );
}

/** On Home, until it was looked at: the other one may have made the last step while this phone was in a pocket. */
export function StampCall({ us }: { us: Us }) {
  const { w, dir, today } = us;
  // Before the preferences are in, everything would look new.
  const read = usePrefsRead(), seen = usePrefs().seen, st = newStamp(useStamps(us), seen, today);
  if (!read || !st) return null;
  return (
    <button className="st-call st-paper" data-paper data-card onClick={() => { vibrate("tap"); show({ k: "goal", id: st.goal.id }); }}>
      <StampArt g={st.goal} day={st.day} rtl={dir === "rtl"} size="5.25rem" />
      <span className="u-grow"><b className="u-h2">{w("post.goal")}</b><small dir="auto">{goalText(us, st.goal.title)}</small></span>
      <Icon name="chevronRight" className="size-6" />
    </button>
  );
}
