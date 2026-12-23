"use client";
import Link from "next/link";
import { useState } from "react";
import { CHECK_ID, CHECK_KIND, checklistRows, cleanCheckState } from "@/lib/checklist";
import { formatDay } from "@/lib/dates";
import { rpc } from "@/lib/duo/client";
import { leave, newCode, post, refresh } from "@/lib/duo/store";
import { putEntry, updatePrefs } from "@/lib/entries";
import { useDayCheckin, useDoneDays, useEntries, useHabits, useImported, useSettings, useWater, useWeights } from "@/lib/hooks";
import type { Key } from "@/lib/i18n";
import { clock, openLog, type LogAt } from "@/lib/log";
import { isDue, scheduleOf } from "@/lib/schedule";
import { toast } from "@/lib/toast";
import { useI18n } from "@/lib/useI18n";
import { usePush } from "@/lib/duo/usePush";
import { vibrate } from "../ui";
import { Icon, type IconName } from "../Icon";
import { Bean, type Face } from "./Bean";
import { Backup } from "./Backup";
import { ShareList } from "./log/AskShare";
import { Pan } from "./parts";
import { useUs } from "./useUs";

const MOODS: Face[] = ["cry", "sad", "calm", "happy", "love"];

/** My side: today's ticks and numbers, what the other one sees, and the way to everything else. */
export function Me() {
  const us = useUs();
  const { t } = useI18n();
  const { w, wt, myRole, today, s, me, wedding } = us;
  const settings = useSettings();
  const habits = useHabits();
  const doneDays = useDoneDays();
  const water = useWater(today);
  const day = useDayCheckin(today);
  const watch = useImported(today);
  const weights = useWeights();
  const saved = useEntries(CHECK_KIND);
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
  const goal = water?.goal ?? settings?.waterGoal ?? 8;
  const check = cleanCheckState(saved?.find((e) => e.id === CHECK_ID)?.data);
  const next = saved && wedding ? checklistRows(wedding, myRole, check, []).find((r) => r.kind !== "linked" && !r.done) : undefined;
  const nextTitle = next ? (next.kind === "custom" ? next.title : t(`ck.${next.id}` as Key)) : "";
  const days: [string, IconName, string][] = [["/day", "sun", w("me.day")], ["/journey", "chart", w("me.progress")], ["/plan", "heart", w("me.plan")]];

  return (
    <div className="u u-pad u-top" style={{ paddingBottom: "8rem" }}>
      <header style={{ display: "flex", alignItems: "flex-end", gap: 14, marginBlock: "0.5rem 1.125rem" }}>
        <Bean role={myRole} face={day?.mood ? MOODS[day.mood - 1] : left === 0 && list.length ? "laugh" : "calm"} size={78} touch act={left === 0 && list.length ? { key: "all", do: ["party", "dance"] } : { key: `${glasses}-${left}`, do: "hop" }} />
        <h1 className="u-big u-grow" style={{ fontSize: `calc(min(2.5rem, ${Math.round(118 / Math.max(5, (me?.name ?? "").length))}vw) * var(--zt))`, minWidth: 0, overflowWrap: "anywhere", paddingBottom: 8 }}>{paired ? <button onClick={() => { setDraft(me?.name ?? ""); setPan("name"); }}>{me?.name}</button> : me?.name || w("you")}</h1>
      </header>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
        <Figure at="water" title={w("me.water")} n={String(glasses)} unit={`/ ${goal}`} tone="u-skybg" full={glasses / goal} />
        <Figure at="habits" title={w("me.habits")} n={String(list.length - left)} unit={`/ ${list.length}`} tone={myRole === "bride" ? "u-sun" : "u-blue"} />
        <Figure at="sleep" title={w("me.sleep")} n={day?.sleep ? clock(day.sleep) : "·"} tone="u-mist" />
        <Figure at="weight" title={w("me.weight")} n={kg ? kg.weightKg.toFixed(1) : "·"} unit={kg ? w("kg") : undefined} tone="u-mist" />
      </div>
      {watch?.steps ? <Link href="/journey" className="u-row" style={{ marginTop: 8, paddingInline: 6 }}><Icon name="trend" className="size-6" /><span className="u-grow" style={{ fontWeight: 700 }}>{w("me.steps")}</span><b className="u-num u-h2">{Math.round(watch.steps).toLocaleString("en-US")}</b></Link> : null}

      {next && next.kind !== "linked" && (
        <section className="u-section">
          <h2 className="u-h2">{w("me.next")}</h2>
          <div className="u-coral" style={{ borderRadius: 30, padding: "1rem 1.125rem" }}>
            <p style={{ fontWeight: 800, fontSize: "calc(1.25rem * var(--zh))" }}>{nextTitle}</p>
            <p className="u-quiet" style={{ marginBottom: 14 }}>{formatDay(next.day, { weekday: "long", day: "numeric", month: "long" })}</p>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              <button className="u-btn u-btn-sm" onClick={() => { vibrate("done"); void putEntry({ id: CHECK_ID, kind: CHECK_KIND, day: null, data: { ...check, done: [...check.done, next.id] } }); }}>{w("done")}</button>
              {paired && <button className="u-btn u-btn-sm u-paperchip" onClick={() => { void post({ kind: "todo", body: nextTitle }); toast("", w("me.told")); }}>{wt("me.tell")}</button>}
            </div>
          </div>
        </section>
      )}

      <section className="u-section">
        <h2 className="u-h2">{w("me.days")}</h2>
        {days.map(([href, icon, label]) => <Link key={href} href={href} className="u-row"><Icon name={icon} className="size-6" /><span className="u-grow" style={{ fontWeight: 700 }}>{label}</span><Icon name="chevronRight" className="size-5" /></Link>)}
      </section>

      {paired && (
        <section className="u-section">
          <h2 className="u-h2">{w("me.two")}</h2>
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
      {pan === "leave" && <Pan title={w("me.leave")} onClose={() => setPan(null)}><p style={{ marginBottom: 18 }}>{w("me.leaveAsk")}</p><div className="u-stack"><button className="u-btn" style={{ background: "#c93423", color: "#fff" }} onClick={() => void us.tryIt(leave).then(() => setPan(null))}>{w("me.leave")}</button><button className="u-btn u-btn-soft" onClick={() => setPan(null)}>{w("cancel")}</button></div></Pan>}
    </div>
  );
}

/** One of today's numbers. It's only read here: a tap goes to where it's entered. */
function Figure({ at, title, n, unit, tone, full }: { at: LogAt; title: string; n: string; unit?: string; tone: string; full?: number }) {
  return (
    <button className={`u-tile ${tone}`} style={{ minHeight: 112, justifyContent: "space-between" }} onClick={() => openLog(at)}>
      {full !== undefined && <span className="u-water" style={{ height: `${Math.min(100, 100 * full)}%` }} aria-hidden />}
      <h2 className="u-h2">{title}</h2>
      <p className="u-num" style={{ fontWeight: 800, fontSize: "calc(2.25rem * var(--zh))", lineHeight: 1.1 }}><span dir="ltr">{n}</span>{unit && <span className="u-quiet" style={{ fontSize: "calc(1.125rem * var(--zt))", fontWeight: 600 }}> {unit}</span>}</p>
    </button>
  );
}
