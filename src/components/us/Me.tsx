"use client";
import Link from "next/link";
import { useState } from "react";
import { formatDay } from "@/lib/dates";
import { rpc } from "@/lib/duo/client";
import { jobName, keepJobs, tickOwn } from "@/lib/duo/jobs";
import { show } from "@/lib/duo/overlay";
import { leave, newCode, refresh } from "@/lib/duo/store";
import { updatePrefs } from "@/lib/entries";
import { useDayCheckin, useDoneDays, useHabits, useSettings, useWater, useWeights } from "@/lib/hooks";
import { isDue, scheduleOf } from "@/lib/schedule";
import { toast } from "@/lib/toast";
import { usePush } from "@/lib/duo/usePush";
import { vibrate } from "../ui";
import { Icon } from "../Icon";
import { setSegment } from "../Segments";
import { Bean, type Face } from "./Bean";
import { Backup } from "./Backup";
import { ShareList } from "./log/AskShare";
import { useWeek, WeekGrid } from "./me/WeekGrid";
import { Pan } from "./parts";
import { HangerArt } from "./onward/art";
import { useJobs } from "./useJobs";
import { useUs } from "./useUs";

const MOODS: Face[] = ["cry", "sad", "calm", "happy", "love"];

/** My side: today's ticks and numbers, what the other one sees, and the way to everything else. */
export function Me() {
  const us = useUs();
  const { w, wt, myRole, today, s, me, wedding } = us;
  const settings = useSettings();
  const habits = useHabits();
  const doneDays = useDoneDays();
  const water = useWater(today);
  const day = useDayCheckin(today);
  const weights = useWeights();
  const jobs = useJobs();
  const push = usePush();
  const [pan, setPan] = useState<"share" | "phone" | "leave" | "name" | null>(null);
  const [draft, setDraft] = useState("");
  const [code, setCode] = useState<string | null>(null);
  const paired = s.phase === "paired";
  const list = [...(habits?.habits ?? []), ...(settings?.supplementsEnabled ? (habits?.supplements ?? []) : [])].filter((h) => h.startDay <= today && isDue(scheduleOf(h), today));
  const isDone = (id: string) => doneDays?.get(id)?.has(today) ?? false;
  const left = list.filter((h) => !isDone(h.id)).length;
  const kg = weights?.[weights.length - 1];
  const glasses = water?.count ?? 0;
  // Paired, the list is on Home and belongs to both. Alone, it is this phone's own.
  const next = jobs && !jobs.shared ? jobs.all.find((j) => !j.done) : undefined;
  const ready = jobs?.all.filter((j) => j.done).length ?? 0;
  const week = useWeek(today);

  return (
    <div className="u u-pad u-top" style={{ paddingBottom: "var(--u-dock-clear)" }}>
      <header className={`p-hero ${myRole === "bride" ? "u-sun" : "u-blue"}`}>
        <h1 className="u-big u-grow">{paired ? <button onClick={() => { setDraft(me?.name ?? ""); setPan("name"); }}>{me?.name}</button> : me?.name || w("you")}</h1>
        <Bean role={myRole} face={day?.mood ? MOODS[day.mood - 1] : left === 0 && list.length ? "laugh" : "calm"} size={128} bust touch act={left === 0 && list.length ? { key: "all", do: ["party", "dance"] } : { key: `${glasses}-${left}`, do: "hop" }} />
        {paired && <button className="o-hang" aria-label={w("wear")} onClick={() => { vibrate("tap"); show({ k: "wear" }); }}><HangerArt size={30} /></button>}
      </header>

      <Link href="/journey" className="p-card" onClick={() => setSegment("journey", "week")}>
        <span className="p-title"><h2 className="u-h2">{w("me.week")}</h2><Icon name="chevronRight" className="size-6" /></span>
        <WeekGrid week={week} today={today} />
      </Link>

      <button className="p-card hb-door" onClick={() => { vibrate("tap"); show({ k: "habits" }); }}>
        <span className="u-grow"><h2 className="u-h2">{w("me.habits")}</h2><small>{list.length ? <><b className="u-num" dir="ltr">{list.length - left} / {list.length}</b> {w("me.today")}</> : w("hab.add")}</small></span>
        <span className="hb-faces" aria-hidden>{list.slice(0, 4).map((h) => <i key={h.id} data-on={isDone(h.id) || undefined}>{h.emoji}</i>)}</span>
        <Icon name="chevronRight" className="size-6" />
      </button>

      <div className="p-doors">
        <Link href="/journey" className="u-tile u-mist" onClick={() => setSegment("journey", "week")}>
          <Slope points={weights?.slice(-10).map((x) => x.weightKg) ?? []} />
          <h2 className="u-h2">{w("me.progress")}</h2>
          <small>{kg ? <><b className="u-num" dir="ltr">{kg.weightKg.toFixed(1)}</b> {w("kg")}</> : null}</small>
        </Link>
        <Link href="/plan" className="u-tile u-mist" onClick={() => setSegment("plan", "hub")}>
          <Ring v={jobs ? ready / Math.max(1, jobs.all.length) : 0} />
          <h2 className="u-h2">{w("me.plan")}</h2>
          <small>{jobs ? <><b className="u-num" dir="ltr">{ready} / {jobs.all.length}</b> {w("me.jobs")}</> : null}</small>
        </Link>
      </div>

      {next && (
        <section className="u-section">
          <h2 className="u-h2">{w("me.next")}</h2>
          <div className="u-coral" style={{ borderRadius: 30, padding: "1rem 1.125rem" }}>
            <p style={{ fontWeight: 800, fontSize: "calc(1.25rem * var(--zh))" }}>{jobName(next, us.lang)}</p>
            <p className="u-quiet" style={{ marginBottom: 14 }}>{formatDay(next.day, { weekday: "long", day: "numeric", month: "long" })}</p>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              <button className="u-btn u-btn-sm" onClick={() => { vibrate("done"); void tickOwn(next.id); }}>{w("done")}</button>
            </div>
          </div>
        </section>
      )}

      <Link href="/day" className="u-row p-day"><Icon name="sun" className="size-6" /><span className="u-grow" style={{ fontWeight: 700 }}>{w("me.day")}</span><Icon name="chevronRight" className="size-5" /></Link>

      {paired && (
        <section className="u-section">
          <h2 className="u-h2">{w("me.two")}</h2>
        {([["wear", "dress", { k: "wear" }], ["vote", "scale", { k: "vote" }], ["later", "mail", { k: "letters" }], ["theday", "ring", { k: "theday" }], ["trip", "sun", { k: "trip" }], ["house", "home", { k: "house" }], ["nums", "chart", { k: "numbers" }]] as const).map(([k, icon, over]) => <button key={k} className="u-row" onClick={() => show(over)}><Icon name={icon} className="size-6" /><span className="u-grow" style={{ fontWeight: 700 }}>{w(k)}</span><Icon name="chevronRight" className="size-5" /></button>)}
        <button className="u-row" onClick={() => setPan("share")}><Icon name="heart" className="size-6" /><span className="u-grow" style={{ fontWeight: 700 }}>{wt("me.sees")}</span><Icon name="chevronRight" className="size-5" /></button>
        {push.can && <button className="u-row" disabled={push.on} onClick={() => void push.ask().then((r) => r !== "settings" && toast("", w(r === "on" ? "me.pushOn" : "me.pushNo")))}><Icon name="bell" className="size-6" /><span className="u-grow" style={{ fontWeight: 700 }}>{push.on ? w("me.pushOn") : w("me.push")}</span></button>}
        </section>
      )}

      <section className="u-section">
        <h2 className="u-h2">{w("me.app")}</h2>
        <Link href="/settings" className="u-row"><Icon name="gear" className="size-6" /><span className="u-grow" style={{ fontWeight: 700 }}>{w("me.settings")}</span><Icon name="chevronRight" className="size-5" /></Link>
        {paired && <button className="u-row" onClick={() => { setPan("phone"); setCode(null); void us.tryIt(async () => setCode(await newCode("me"))); }}><Icon name="repeat" className="size-6" /><span className="u-grow" style={{ fontWeight: 700 }}>{w("me.phone")}</span></button>}
        {s.phase !== "none" && s.phase !== "loading" && <button className="u-row" style={{ color: "var(--u-coral)" }} onClick={() => setPan("leave")}><Icon name="close" className="size-6" /><span className="u-grow" style={{ fontWeight: 700 }}>{w("me.leave")}</span></button>}
      </section>

      <Backup us={us} />

      {pan === "share" && <Pan title={wt("me.sees")} onClose={() => setPan(null)}><ShareList us={us} /></Pan>}
      {pan === "name" && (
        <Pan title={w("me.rename")} onClose={() => setPan(null)}>
          <form className="u-stack" onSubmit={(e) => { e.preventDefault(); const name = draft.trim(); if (name) void us.tryIt(async () => { await rpc("me_set", { p: { name } }); refresh(["members"], 0); void updatePrefs({ myName: name }); setPan(null); }); }}>
            <input className="u-field" maxLength={30} value={draft} aria-label={w("me.rename")} onChange={(e) => setDraft(e.target.value)} />
            <button className="u-btn" disabled={!draft.trim()}>{w("save")}</button>
          </form>
        </Pan>
      )}
      {pan === "phone" && <Pan title={w("me.phone")} onClose={() => setPan(null)}><p className="u-big" dir="ltr" style={{ fontSize: "calc(2.75rem * var(--zh))", textAlign: "center", padding: "20px 0" }}>{code ?? "····-····"}</p><p className="u-quiet">{w("me.phoneSub")}</p></Pan>}
      {pan === "leave" && <Pan title={w("me.leave")} onClose={() => setPan(null)}><p style={{ marginBottom: 18 }}>{w("me.leaveAsk")}</p><div className="u-stack"><button className="u-btn" style={{ background: "#c93423", color: "#fff" }} onClick={() => void us.tryIt(async () => { await keepJobs(wedding); await leave(); }).then(() => setPan(null))}>{w("me.leave")}</button><button className="u-btn u-btn-soft" onClick={() => setPan(null)}>{w("cancel")}</button></div></Pan>}
    </div>
  );
}

/** The last weigh-ins as one falling line. */
function Slope({ points }: { points: number[] }) {
  const { dir } = useUs();
  if (points.length < 2) return <span className="p-pic"><Icon name="trend" className="size-10" /></span>;
  const hi = Math.max(...points), lo = Math.min(...points);
  const xy = points.map((k, i) => { const x = 6 + (i / (points.length - 1)) * 88; return [dir === "rtl" ? 100 - x : x, 8 + ((hi - k) / Math.max(0.3, hi - lo)) * 40]; });
  const [x, y] = xy[xy.length - 1];
  return <svg viewBox="0 0 100 56" className="p-pic" aria-hidden><path d={`M${xy.map((p) => p.map((n) => n.toFixed(1)).join(" ")).join("L")}`} fill="none" stroke="var(--p-mine)" strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" /><circle cx={x} cy={y} r={7} fill="var(--u-paper)" stroke="var(--p-mine)" strokeWidth={5} /></svg>;
}
/** How much of the wedding list is ticked, round a heart. */
function Ring({ v }: { v: number }) {
  return <svg viewBox="0 0 56 56" className="p-pic" aria-hidden><circle cx={28} cy={28} r={23} fill="none" stroke="var(--u-coral-soft)" strokeWidth={8} /><circle cx={28} cy={28} r={23} fill="none" stroke="#ff8a6b" strokeWidth={8} strokeLinecap="round" pathLength={100} strokeDasharray={`${Math.max(v ? 4 : 0, v * 100)} 100`} transform="rotate(-90 28 28)" /><path d="M28 38c-7-5-10-8-10-12a5 5 0 0 1 10-2.500 5 5 0 0 1 10 2.500c0 4-3 7-10 12Z" fill="#ff8a6b" /></svg>;
}
