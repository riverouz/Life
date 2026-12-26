"use client";
import Link from "next/link";
import { useState } from "react";
import { addDays, formatDay } from "@/lib/dates";
import { pickCoachTip } from "@/lib/coach";
import { exportHealthReport } from "@/lib/healthPdf";
import { occasionOf } from "@/lib/hijri";
import { readinessOf } from "@/lib/readiness";
import { rpc } from "@/lib/duo/client";
import { jobName, keepJobs, tickOwn } from "@/lib/duo/jobs";
import { show } from "@/lib/duo/overlay";
import { leave, newCode, refresh } from "@/lib/duo/store";
import { updatePrefs } from "@/lib/entries";
import { useDayCheckin, useEntries, useImported, usePrefs, useSettings, useSets, useWater } from "@/lib/hooks";
import { weekShare } from "@/lib/weekGrid";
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
import { LOOK, statsOf, useMyDay, useSeries } from "./health/data";
import { Peek } from "./health/Peek";
import { LowTubs } from "./health/Shelf";
import { Rings } from "./health/Rings";
import { MOOD_FACES, Tiles } from "./health/Tiles";
import { ShareList } from "./log/AskShare";
import { Away } from "./health/HomeDay";
import { TwoHabits } from "./habits/Two";
import { Moments } from "./me/Moments";
import { Tasks } from "./me/Tasks";
import { useWeek } from "./me/WeekGrid";
import { Pan, useBelow } from "./parts";
import { useJobs } from "./useJobs";
import { useHour, useUs } from "./useUs";

/** My habits and my body first: today's rings, the habits to tick, every number. Then the ways to progress and the plan, and the app. The week itself is shown in Progress alone. */
export function Me() {
  const us = useUs();
  const hour = useHour();
  const { w, wt, myRole, today, s, me, wedding } = us;
  const day = useMyDay(today);
  const series = useSeries(today);
  const checkin = useDayCheckin(today);
  const watchToday = useImported(today);
  const waterToday = useWater(today);
  const energies = useEntries("energy");
  const sets = useSets();
  const settings = useSettings();
  const prefs = usePrefs();
  const jobs = useJobs();
  const push = usePush();
  const [pan, setPan] = useState<"share" | "phone" | "leave" | "name" | null>(null);
  const [draft, setDraft] = useState("");
  const [code, setCode] = useState<string | null>(null);
  const paired = s.phase === "paired", below = useBelow();
  const all = !!day && day.due.length > 0 && day.did === day.due.length;
  // Paired, the list is on Home and belongs to both. Alone, it is this phone's own.
  const next = jobs && !jobs.shared ? jobs.all.find((j) => !j.done) : undefined;
  const ready = jobs?.all.filter((j) => j.done).length ?? 0;
  const week = useWeek(today), share = week && weekShare(week, today);

  const sleepGoal = prefs.goals.sleep ?? 7.5;
  const energyToday = Number(energies?.find((e) => e.day === today)?.data.level) || null;
  const rhrVals = series ? [...series.heart.entries()].filter(([d]) => d < today && d >= addDays(today, -14)).map(([, v]) => v) : [];
  const rhrBase = rhrVals.length >= 3 ? rhrVals.reduce((a, b) => a + b, 0) / rhrVals.length : null;
  const rhrToday = series?.heart.get(today) ?? watchToday?.resting ?? null;
  const readiness = readinessOf({
    sleepHours: checkin?.sleep ?? null,
    sleepGoal,
    deepMin: watchToday?.deep ?? null,
    remMin: watchToday?.rem ?? null,
    rhrToday,
    rhrBaseline: rhrBase,
    mood: checkin?.mood ?? null,
    energy: energyToday,
  });
  const longestOpenStreak = day
    ? Math.max(0, ...day.due.filter((x) => !day.isDone(x)).map((x) => statsOf(x, day.days(x), today, day.settings).current))
    : 0;
  const coachTip = pickCoachTip({
    month: Number(today.slice(5, 7)),
    hour: hour ?? 12,
    ramadan: prefs.ramadan || occasionOf(today) === "ramadan",
    workedOutToday: !!sets?.some((x) => x.day === today),
    stepsToday: watchToday?.steps ?? 0,
    recentSleep: series ? [today, addDays(today, -1), addDays(today, -2)].map((d) => series.sleep.get(d) ?? null) : [],
    sleepGoal,
    waterCount: waterToday?.count ?? 0,
    waterGoal: settings?.waterGoal ?? 8,
    rhrToday,
    rhrBase,
    longestOpenStreak,
  });
  const ar = us.lang === "ar";

  return (
    <div className="u u-pad u-top" style={{ paddingBottom: "var(--u-dock-clear)" }}>
      <header className={`v-top ${myRole === "bride" ? "u-sun" : "u-blue"}`}>
        <div className="v-bar1">
          <h1 className="u-h u-grow">{paired ? <button onClick={() => { setDraft(me?.name ?? ""); setPan("name"); }}><bdi>{me?.name}</bdi></button> : <bdi>{me?.name || w("tab.health")}</bdi>}</h1>
          <button className="u-round u-paper" aria-label={ar ? "بحث" : "Search"} onClick={() => { vibrate("tap"); show({ k: "search" }); }}><Icon name="search" className="size-6" /></button>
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
        {readiness && (
          <div style={{ display: "flex", justifyContent: "center", paddingBottom: 10 }}>
            <span className="up-readiness" data-level={readiness.level}>
              <b className="u-num">{readiness.score}</b>
              <span>{readiness.level === "push" ? (ar ? "جاهز للانطلاق" : "Ready to push") : readiness.level === "steady" ? (ar ? "يوم متوازن" : "Steady day") : (ar ? "وقت راحة" : "Recover gently")}</span>
            </span>
          </div>
        )}
      </header>

      {day && (
        <Link href="/journey" className="st-paper st-rhythm-strip" data-paper onClick={() => setSegment("journey", "week")}>
          <div>
            <b className="u-num">{day.due.length ? Math.round((day.did / day.due.length) * 100) : 0}%</b>
            <small>{ar ? "اليوم" : "Today"}</small>
          </div>
          <div>
            <b className="u-num">🔥 {Math.max(0, ...day.due.map((h) => statsOf(h, day.days(h), today, day.settings).current))}</b>
            <small>{ar ? "أطول سلسلة" : "Best run"}</small>
          </div>
          <div>
            <b className="u-num">{share !== null ? `${share}%` : "—"}</b>
            <small>{ar ? "7 أيام" : "7 days"}</small>
          </div>
        </Link>
      )}

      {coachTip && (
        <div className="up-coach" role="status">
          <i aria-hidden>{coachTip.emoji}</i>
          <div><b>{coachTip.title[us.lang]}</b><small>{coachTip.body[us.lang]}</small></div>
        </div>
      )}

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

      <div className="p-doors">
        <Link href="/journey" className="u-tile u-mist st-paper" data-paper onClick={() => setSegment("journey", "week")}>
          <Fill v={(share ?? 0) / 100} />
          <h2 className="u-h2">{w("me.progress")}</h2>
          <small>{share !== null ? <><b className="u-num" dir="ltr">{share}%</b> {w("me.now")}</> : null}</small>
        </Link>
        <Link href="/plan" className="u-tile u-mist st-paper" data-paper onClick={() => setSegment("plan", "hub")}>
          <Ring v={jobs ? ready / Math.max(1, jobs.all.length) : 0} />
          <h2 className="u-h2">{w("me.plan")}</h2>
          <small>{jobs ? <><b className="u-num" dir="ltr">{ready} / {jobs.all.length}</b> {w("me.jobs")}</> : null}</small>
        </Link>
      </div>
      <div className="st-me-actions">
        <button type="button" data-paper className="st-chip-btn" onClick={() => { vibrate("tap"); show({ k: "search" }); }}>
          <Icon name="search" className="size-4" />
          <span>{ar ? "بحث شامل" : "Spotlight"}</span>
        </button>
        <button type="button" data-paper className="st-chip-btn" onClick={() => { vibrate("tap"); show({ k: "calm" }); }}>
          <span>🌙</span>
          <span>{ar ? "مزج أصوات النوم" : "Sleep Mixer"}</span>
        </button>
        <button type="button" data-paper className="st-chip-btn" onClick={() => { vibrate("tap"); void exportHealthReport(today, us.lang, 30).then((res) => toast(res === "failed" ? "⚠️" : "📄", res === "failed" ? (ar ? "تعذر التصدير" : "Export failed") : (ar ? "تم حفظ التقرير" : "Health PDF ready"))); }}>
          <Icon name="chart" className="size-4" />
          <span>{ar ? "تقرير PDF" : "PDF Report"}</span>
        </button>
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

/** How much of the last seven days was kept: a disc as full as they were, like the days inside. */
function Fill({ v }: { v: number }) {
  const y = 52 - 48 * v;
  return <svg viewBox="0 0 56 56" className="p-pic" aria-hidden><circle cx={28} cy={28} r={26} fill="var(--p-off)" />{v > 0 && <path d={v >= 1 ? "M28 2a26 26 0 0 1 0 52a26 26 0 0 1 0-52Z" : (() => { const h = Math.sqrt(Math.max(0, 26 ** 2 - (y - 28) ** 2)); return `M${28 - h} ${y}A26 26 0 ${y < 28 ? 1 : 0} 0 ${28 + h} ${y}Z`; })()} fill="var(--p-mine)" />}</svg>;
}
/** How much of the wedding list is ticked, round a heart. */
function Ring({ v }: { v: number }) {
  return <svg viewBox="0 0 56 56" className="p-pic" aria-hidden><circle cx={28} cy={28} r={23} fill="none" stroke="var(--u-coral-soft)" strokeWidth={8} /><circle cx={28} cy={28} r={23} fill="none" stroke="#ff8a6b" strokeWidth={8} strokeLinecap="round" pathLength={100} strokeDasharray={`${Math.max(v ? 4 : 0, v * 100)} 100`} transform="rotate(-90 28 28)" /><path d="M28 38c-7-5-10-8-10-12a5 5 0 0 1 10-2.500 5 5 0 0 1 10 2.500c0 4-3 7-10 12Z" fill="#ff8a6b" /></svg>;
}
