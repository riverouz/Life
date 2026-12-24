"use client";
import { useRouter } from "next/navigation";
import { memo, useEffect, useRef, type ReactNode } from "react";
import { burst } from "@/lib/burst";
import { daysBetween, localDay } from "@/lib/dates";
import { houseOf, markOf } from "@/lib/duo/marks";
import { missionFor, missionState, missionText } from "@/lib/duo/mission";
import { show } from "@/lib/duo/overlay";
import { slotAt } from "@/lib/duo/rules";
import { post } from "@/lib/duo/store";
import { thingsOf } from "@/lib/duo/things";
import { askedOf } from "@/lib/duo/twos";
import { votesFor } from "@/lib/duo/vote";
import { Icon } from "../../Icon";
import { vibrate } from "../../ui";
import { Bean } from "../Bean";
import type { Us } from "../useUs";
import { FlagArt, HangerArt, HouseArt, NumsArt, RingsArt, SailArt, TimeArt, TwoArt, VoteArt } from "./art";
import { daysToTrip, tripState } from "./Things";
import { VoteRow } from "./Votes";

/** One small thing for today that takes both of them. */
export function MissionCard({ us }: { us: Us }) {
  const { s, w, lang, today, me, them, myRole, theirRole } = us;
  const router = useRouter();
  const box = useRef<HTMLButtonElement>(null);
  const m = s.couple ? missionFor(s.couple.id, today) : null;
  const mine = !!m && missionState(m, s, today, me), theirs = !!m && missionState(m, s, today, them), both = mine && theirs;
  const key = `life-mission:${today}`;
  useEffect(() => {
    if (!both || localStorage.getItem(key)) return;
    const id = setTimeout(() => { localStorage.setItem(key, "1"); vibrate("done"); burst(box.current, myRole, 24); }, 700);
    return () => clearTimeout(id);
  }, [both, key, myRole]);
  if (!m || !them) return null;
  const go = () => {
    vibrate("tap");
    if (m.go === "question") show({ k: "question", day: today });
    else if (m.go === "plate") show({ k: "plate", day: today, slot: slotAt(new Date().getHours()) });
    else if (m.go === "night") show({ k: "night" });
    else router.push("/chat");
  };
  return (
    <button ref={box} className="o-mission" data-done={both || undefined} onClick={go}>
      <span className="o-art" aria-hidden>{m.art}</span>
      <span className="u-grow"><small>{w("mission")}</small><b>{missionText(m, lang, myRole === "bride")}</b></span>
      <span className="o-two">
        {([[theirRole, theirs], [myRole, mine]] as const).map(([r, d]) => <span key={r} data-role={r} data-on={d || undefined}><Bean role={r} face={both ? "love" : d ? "happy" : "calm"} size={44} bust />{d && <i className="u-pop"><Icon name="check" className="size-4" /></i>}</span>)}
      </span>
    </button>
  );
}

/** A round day: a hundred to go, a month married, a year. */
export function MarkCard({ us }: { us: Us }) {
  const { s, w, today, wedding, myRole, theirRole } = us;
  const router = useRouter();
  const m = markOf(today, wedding);
  if (!m || m.k === "days.wed") return null;
  const text = w(m.k, { n: m.n ?? 0 }), body = `${text} 🎉`;
  const sent = s.posts.some((p) => p.author === s.me && p.body === body && localDay(p.created_at) === today);
  return (
    <section className="o-mark u-coral">
      <span className="o-pair" aria-hidden><Bean role={theirRole} face="laugh" size={84} bust act={{ key: 1, do: ["party", "cheer"] }} /><Bean role={myRole} face="love" size={84} bust act={{ key: 1, do: ["cheer", "dance"] }} /></span>
      <h2 className="u-h">{text}</h2>
      {!sent && <button className="u-btn u-btn-sun" onClick={(e) => { vibrate("done"); burst(e.currentTarget, myRole, 20, "party"); void post({ kind: "text", body }); setTimeout(() => router.push("/chat"), 450); }}>{w("mark.card")}</button>}
    </section>
  );
}

/** A question that waits for my pick comes before everything that can wait. */
export function VoteCall({ us }: { us: Us }) {
  const v = votesFor(us.s.votes);
  return v ? <div className="o-call"><VoteRow us={us} v={v} /></div> : null;
}

/** The way to everything the two of them share, in one row under the thumb. */
export function Shelf({ us }: { us: Us }) {
  const { s, w, wedding, today } = us;
  const t = tripState(us), wed = !!wedding && today > wedding;
  const need = thingsOf(s.things, "home").filter((x) => !x.done_at).length;
  const list: { id: string; art: ReactNode; label: string; n?: number; go: () => void }[] = [
    { id: "wear", art: <HangerArt size={40} />, label: w("wear"), go: () => show({ k: "wear" }) },
    { id: "vote", art: <VoteArt size={42} />, label: w("vote.short"), n: s.votes.filter((v) => !v.done_at && v.mine === null).length, go: () => show({ k: "vote" }) },
    { id: "later", art: <TimeArt size={42} />, label: w("later.short"), go: () => show({ k: "letters" }) },
    { id: "trip", art: <SailArt size={42} />, label: w("trip.short"), n: t.left !== null && t.left > 0 && t.left < 100 ? t.left : 0, go: () => show({ k: "trip" }) },
    { id: "house", art: <HouseArt size={50} />, label: w("house"), n: need, go: () => show({ k: "house" }) },
    { id: "two", art: <TwoArt size={42} />, label: w("two.short"), n: askedOf(s.twos, us.me?.seat).length, go: () => show({ k: "habits" }) },
    { id: "nums", art: <NumsArt size={42} />, label: w("nums.short"), go: () => show({ k: "numbers" }) },
    // The plan of the day makes room for the goals once the day has been.
    wedding && !wed ? { id: "day", art: <RingsArt size={44} />, label: w("theday"), go: () => show({ k: "theday" }) } : { id: "goal", art: <FlagArt size={42} />, label: w("goals.short"), go: () => show({ k: "goal" }) },
  ];
  // After the wedding the home comes first; the trip leads while it is near.
  const days = wedding ? daysBetween(today, wedding) : 99;
  const first = days >= 0 && days <= 14 ? "day" : t.on || (t.left !== null && t.left >= 0 && t.left <= 21) ? "trip" : wed ? "house" : "wear";
  list.sort((a, b) => +(b.id === first) - +(a.id === first));
  return <nav className="o-shelf" aria-label={w("me.two")}>{list.map((x) => <button key={x.id} onClick={() => { vibrate("tap"); x.go(); }}><i>{x.art}{!!x.n && <b className="u-num">{x.n}</b>}</i><span>{x.label}</span></button>)}</nav>;
}

/** The honeymoon as a card, from two months before it until they are home. */
export function TripCard({ us }: { us: Us }) {
  const { s, w } = us;
  const t = tripState(us);
  if (t.left === null || t.left > 60 || t.over) return null;
  const near = t.left <= 10;
  const pack = thingsOf(s.things, "pack"), left = pack.filter((x) => !x.done_at).length;
  return (
    <button className="o-trip u-skybg" onClick={() => show({ k: "trip", list: near && left ? "pack" : undefined })}>
      <SailArt size={56} />
      <span className="u-grow"><b dir="auto">{t.to ?? w("trip")}</b><small>{t.on ? w("trip.on") : <><span className="u-num">{t.left}</span> {daysToTrip(us, t.left ?? 0)}</>}</small></span>
      {pack.length > 0 && <span className="u-num o-left" dir="ltr">{pack.length - left}/{pack.length}</span>}
    </button>
  );
}

/** What goes up behind the arch once they are married, a piece at a time: the way through it leads home. */
export const HillHouse = memo(function HillHouse({ left }: { left: number | null }) {
  const up = houseOf(left === null ? -1 : -left);
  if (!up.has("walls")) return null;
  return (
    <g transform="translate(195 320) scale(0.94)">
      {up.has("tree") && <g transform="translate(-51 4)"><path d="M0 0V-20" stroke="#8f86a8" strokeWidth={5} strokeLinecap="round" /><circle cy={-30} r={14} fill="#3fa37a" /><circle cx={-5} cy={-27} r={2.5} fill="#ff5d4d" /><circle cx={5} cy={-34} r={2.5} fill="#ff5d4d" /></g>}
      {up.has("chimney") && <path d="M10-52h8v18h-8Z" fill="#c9584a" />}
      <path d="M-22 4V-26H22V4Z" fill="var(--on-wall)" /><path d="M-29-23L0-49 29-23Q28-20 25-20H-25Q-28-20-29-23Z" fill="#e8694f" />
      {up.has("door") && <path d="M-6 4V-9a6 6 0 0 1 12 0V4Z" fill="#3f7bf6" />}
      {up.has("windows") && <g fill="#ffd873"><rect x={-18} y={-15} width={8.5} height={8.5} rx={2} /><rect x={9.5} y={-15} width={8.5} height={8.5} rx={2} /><circle cy={-31} r={4} /></g>}
      {up.has("fence") && <path d="M-27 6V-4M-19 6V-4M-11 6V-4M11 6V-4M19 6V-4M27 6V-4M-29 1H-9M9 1H29" stroke="var(--u-cloud)" strokeWidth={3} strokeLinecap="round" />}
      {up.has("lantern") && <><path d="M-22-72V-58" stroke="#8f86a8" strokeWidth={2} strokeLinecap="round" /><circle className="h-halo" cx={-22} cy={-54} r={11} fill="#ffd76a" /><circle cx={-22} cy={-54} r={4} fill="#ffc531" /></>}
      {up.has("flag") && <><path d="M0-49V-66" stroke="var(--h-leg)" strokeWidth={2.500} strokeLinecap="round" /><path d="M1-66l13 4.500L1-57Z" fill="#ffc531" /></>}
    </g>
  );
});
