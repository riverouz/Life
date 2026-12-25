"use client";
import Link from "next/link";
import { useState } from "react";
import { formatDay } from "@/lib/dates";
import { storyWeekDay } from "@/lib/insights";
import { rpc } from "@/lib/duo/client";
import { jobName, keepJobs, tickOwn } from "@/lib/duo/jobs";
import { show } from "@/lib/duo/overlay";
import { leave, newCode, refresh } from "@/lib/duo/store";
import { updatePrefs } from "@/lib/entries";
import { useDayCheckin, useWeights } from "@/lib/hooks";
import { toast } from "@/lib/toast";
import { usePush } from "@/lib/duo/usePush";
import { vibrate } from "../ui";
import { Icon } from "../Icon";
import { setSegment } from "../Segments";
import { Bean } from "./Bean";
import { Backup } from "./Backup";
import { Board } from "./health/Board";
import { Ease } from "./health/Ease";
import { TogetherCard } from "./health/Together";
import { MonthTell } from "./story/Month";
import { LOOK, useMyDay, useSeries } from "./health/data";
import { Peek } from "./health/Peek";
import { LowTubs } from "./health/Shelf";
import { Rings } from "./health/Rings";
import { MOOD_FACES, Tiles } from "./health/Tiles";
import { ShareList } from "./log/AskShare";
import { Away } from "./health/HomeDay";
import { TwoHabits } from "./habits/Two";
import { Moments } from "./me/Moments";
import { Tasks } from "./me/Tasks";
import { useTale } from "./story/Story";
import { useWeek, WeekGrid } from "./me/WeekGrid";
import { Pan, useBelow } from "./parts";
import { useJobs } from "./useJobs";
import { useUs } from "./useUs";

/** My habits and my body first: today's rings, the habits to tick, every number. Then the week, the plan and the app. */
export function Me() {
  const us = useUs();
  const { w, wt, myRole, today, s, me, wedding } = us;
  const day = useMyDay(today);
  const series = useSeries(today);
  const checkin = useDayCheckin(today);
  const weights = useWeights();
  const jobs = useJobs();
  const push = usePush();
  const [pan, setPan] = useState<"share" | "phone" | "leave" | "name" | null>(null);
  const [draft, setDraft] = useState("");
  const [code, setCode] = useState<string | null>(null);
  const paired = s.phase === "paired", below = useBelow();
  const all = !!day && day.due.length > 0 && day.did === day.due.length;
  const kg = weights?.[weights.length - 1];
  // Paired, the list is on Home and belongs to both. Alone, it is this phone's own.
  const next = jobs && !jobs.shared ? jobs.all.find((j) => !j.done) : undefined;
  const ready = jobs?.all.filter((j) => j.done).length ?? 0;
  const week = useWeek(today), tale = useTale(us, storyWeekDay(today));

  return (
    <div className="u u-pad u-top" style={{ paddingBottom: "var(--u-dock-clear)" }}>
      <header className={`v-top ${myRole === "bride" ? "u-sun" : "u-blue"}`}>
        <div className="v-bar1">
          <h1 className="u-h u-grow">{paired ? <button onClick={() => { setDraft(me?.name ?? ""); setPan("name"); }}><bdi>{me?.name}</bdi></button> : <bdi>{me?.name || w("tab.health")}</bdi>}</h1>
          <Link href="/settings" className="u-round u-paper" aria-label={w("me.settings")}><Icon name="gear" className="size-6" /></Link>
        </div>
        <div className="v-stage">
          <Rings size={212} width={16} gap={4} parts={(day?.rings ?? []).map((r) => ({ id: r.id, v: r.v, hue: LOOK[r.id].hue }))}>
            <Bean role={myRole} face={checkin?.mood ? MOOD_FACES[checkin.mood - 1] : all ? "laugh" : "calm"} size={92} bust touch act={all ? { key: "all", do: ["party", "dance"] } : { key: day ? `${day.did}-${day.rings[2].big}` : "", do: "hop" }} />
          </Rings>
          <div className="v-keys">
            {day?.rings.map((r) => (
              <button key={r.id} style={{ color: LOOK[r.id].hue }} aria-label={`${w(`st.${r.id}`)}: ${r.big} / ${r.of}`} onClick={() => { vibrate("tap"); show({ k: "stat", id: r.id }); }}>
                <i><Icon name={LOOK[r.id].icon} className="size-5" /></i>
                <span><b className="u-num" dir="ltr">{r.big}</b><small className="u-num" dir="ltr">/ {r.of}</small></span>
              </button>
            ))}
          </div>
        </div>
      </header>

      {day && !day.away && <Peek day={day} watch=".v-stage" />}
      <Moments us={us} />
      {day && (day.away ? <Away us={us} until={day.settings.awayUntil} /> : <Board us={us} day={day} />)}
      {day && !day.away && <LowTubs us={us} />}
      {day && !day.away && <Ease us={us} />}
      {below && <>
      <TwoHabits us={us} />
      {day && !day.away && <Tasks us={us} />}
      {series && day && <Tiles us={us} series={series} skip={day.rings.map((r) => r.id)} />}
      {series && <TogetherCard us={us} series={series} />}

      <section className="v-sec lk-week">
        <header><h2 className="u-h">{w("me.week")}</h2>{tale && <button className="u-chip" onClick={() => { vibrate("tap"); show({ k: "story" }); }}><Icon name="spark" className="size-5" />{w("tale.short")}</button>}</header>
        <Link href="/journey" className="p-card" aria-label={w("me.week")} onClick={() => setSegment("journey", "week")}><WeekGrid week={week} today={today} /></Link>
        <MonthTell us={us} />
      </section>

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

      {paired && (
        <section className="u-section">
          <h2 className="u-h2">{w("me.two")}</h2>
        {([["theday", "ring", { k: "theday" }], ["nums", "chart", { k: "numbers" }]] as const).map(([k, icon, over]) => <button key={k} className="u-row" onClick={() => { vibrate("tap"); show(over); }}><Icon name={icon} className="size-6" /><span className="u-grow" style={{ fontWeight: 700 }}>{w(k)}</span><Icon name="chevronRight" className="size-5" /></button>)}
        <button className="u-row" onClick={() => setPan("share")}><Icon name="heart" className="size-6" /><span className="u-grow" style={{ fontWeight: 700 }}>{wt("me.sees")}</span><Icon name="chevronRight" className="size-5" /></button>
        {push.can && <button className="u-row" disabled={push.on} onClick={() => void push.ask().then((r) => r !== "settings" && toast("", w(r === "on" ? "me.pushOn" : "me.pushNo")))}><Icon name="bell" className="size-6" /><span className="u-grow" style={{ fontWeight: 700 }}>{push.on ? w("me.pushOn") : w("me.push")}</span></button>}
        </section>
      )}

      {s.phase !== "none" && s.phase !== "loading" && <section className="u-section">
        <h2 className="u-h2">{w("me.app")}</h2>
        {paired && <button className="u-row" onClick={() => { setPan("phone"); setCode(null); void us.tryIt(async () => setCode(await newCode("me"))); }}><Icon name="repeat" className="size-6" /><span className="u-grow" style={{ fontWeight: 700 }}>{w("me.phone")}</span></button>}
        <button className="u-row" style={{ color: "var(--u-coral)" }} onClick={() => setPan("leave")}><Icon name="close" className="size-6" /><span className="u-grow" style={{ fontWeight: 700 }}>{w("me.leave")}</span></button>
      </section>}

      <Backup us={us} />
      </>}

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
