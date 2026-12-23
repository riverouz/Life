"use client";
import Link from "next/link";
import { useState } from "react";
import { addWater, setMood, setSleep, toggleHabit } from "@/lib/actions";
import { CHECK_ID, CHECK_KIND, checklistRows, cleanCheckState } from "@/lib/checklist";
import { formatDay } from "@/lib/dates";
import { rpc } from "@/lib/duo/client";
import { leave, newCode, post, refresh } from "@/lib/duo/store";
import { putEntry, updatePrefs } from "@/lib/entries";
import { useDayCheckin, useDoneDays, useEntries, useHabits, useImported, useSettings, useWater, useWeights } from "@/lib/hooks";
import { displayName, MOOD_KEYS, type Key } from "@/lib/i18n";
import { isDue, scheduleOf } from "@/lib/schedule";
import { toast } from "@/lib/toast";
import { useI18n } from "@/lib/useI18n";
import { usePush } from "@/lib/duo/usePush";
import { vibrate } from "../ui";
import { Icon, type IconName } from "../Icon";
import { WeightSheet } from "../WeightSheet";
import { Bean, type Face } from "./Bean";
import { Backup } from "./Backup";
import { ShareList } from "./Overlays";
import { Pan } from "./parts";
import { useUs } from "./useUs";

const MOODS: Face[] = ["cry", "sad", "calm", "happy", "love"];

/** My side: today's ticks and numbers, what the other one sees, and the way to everything else. */
export function Me() {
  const us = useUs();
  const { t, lang } = useI18n();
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
  const [pan, setPan] = useState<"sleep" | "weight" | "share" | "phone" | "leave" | "name" | null>(null);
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
  const hoursText = (h: number) => `${Math.floor(h)}:${String(Math.round((h % 1) * 60)).padStart(2, "0")}`;
  const more: [string, IconName, string][] = [["/day", "sun", w("me.day")], ["/journey", "chart", w("me.progress")], ["/plan", "heart", w("me.plan")], ["/settings", "gear", w("me.settings")]];

  return (
    <div className="u u-pad u-top" style={{ paddingBottom: "8rem" }}>
      <header style={{ display: "flex", alignItems: "flex-end", gap: 14, marginBlock: "0.5rem 1.125rem" }}>
        <Bean role={myRole} face={day?.mood ? MOODS[day.mood - 1] : left === 0 && list.length ? "laugh" : "calm"} size={78} touch act={left === 0 && list.length ? { key: "all", do: ["party", "dance"] } : { key: `${glasses}-${left}`, do: "hop" }} />
        <h1 className="u-big u-grow" style={{ fontSize: `calc(min(2.5rem, ${Math.round(118 / Math.max(5, (me?.name ?? "").length))}vw) * var(--zt))`, minWidth: 0, overflowWrap: "anywhere", paddingBottom: 8 }}>{paired ? <button onClick={() => { setDraft(me?.name ?? ""); setPan("name"); }}>{me?.name}</button> : me?.name || w("you")}</h1>
      </header>

      <div className={myRole === "bride" ? "u-sun" : "u-blue"} style={{ borderRadius: 30, display: "flex", justifyContent: "space-between", padding: "10px 12px", marginBottom: 12 }} role="group" aria-label={w("me.mood")}>
        {MOODS.map((f, i) => (
          <button key={f} aria-label={t(MOOD_KEYS[i])} aria-pressed={day?.mood === i + 1} style={{ opacity: day?.mood && day.mood !== i + 1 ? 0.35 : 1, minWidth: 48, minHeight: 48 }} onClick={() => { vibrate("tap"); void setMood(today, day?.mood === i + 1 ? null : ((i + 1) as 1)); }}><Bean role={myRole} face={f} size={52} bust /></button>
        ))}
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
        <div className="u-tile u-skybg" style={{ minHeight: 148 }}>
          <span className="u-water" style={{ height: `${Math.min(100, (100 * glasses) / goal)}%` }} aria-hidden />
          <h2 className="u-h2">{w("me.water")}</h2>
          <p className="u-num" style={{ position: "relative", fontWeight: 800, fontSize: "calc(2.25rem * var(--zh))", lineHeight: 1.1 }}>{glasses}<span className="u-quiet" style={{ fontSize: "calc(1.125rem * var(--zb))", fontWeight: 600 }}> / {goal}</span></p>
          <div style={{ position: "absolute", bottom: 12, insetInlineEnd: 12, display: "flex", gap: 8 }}>
            {glasses > 0 && <button className="u-round u-paperchip" aria-label="−1" onClick={() => { vibrate("tick"); void addWater(today, -1); }}><Icon name="minus" className="size-5" /></button>}
            <button className="u-round" style={{ background: "var(--u-blue)", color: "#fff" }} aria-label="+1" onClick={() => { vibrate("tap"); void addWater(today, 1); }}><Icon name="plus" className="size-6" /></button>
          </div>
        </div>
        <button className="u-tile u-mist" onClick={() => setPan("sleep")}><h2 className="u-h2">{w("me.sleep")}</h2><p className="u-num" style={{ fontWeight: 800, fontSize: "calc(2.25rem * var(--zh))", lineHeight: 1.1 }}>{day?.sleep ? hoursText(day.sleep) : "+"}</p></button>
        <button className="u-tile u-mist" onClick={() => setPan("weight")}><h2 className="u-h2">{w("me.weight")}</h2><p className="u-num" style={{ fontWeight: 800, fontSize: "calc(2.25rem * var(--zh))", lineHeight: 1.1 }}>{kg ? kg.weightKg.toFixed(1) : "+"}<span className="u-quiet" style={{ fontSize: "calc(1.125rem * var(--zb))", fontWeight: 600 }}> {kg ? w("kg") : ""}</span></p></button>
        <Link href="/journey" className="u-tile u-mist"><h2 className="u-h2">{w("me.steps")}</h2><p className="u-num" style={{ fontWeight: 800, fontSize: "calc(2.25rem * var(--zh))", lineHeight: 1.1 }}>{watch?.steps ? Math.round(watch.steps).toLocaleString("en-US") : "·"}</p></Link>
      </div>

      <Backup us={us} />

      <section className="u-section">
        <h2 className="u-h2">{w("me.today")}</h2>
        {list.map((h) => {
          const done = isDone(h.id);
          return (
            <button key={h.id} className="u-row" role="checkbox" aria-checked={done} onClick={() => { vibrate(done ? "tick" : "done"); void toggleHabit(h.id, today); }}>
              <span className="u-tick" data-on={done} data-role={myRole}>{done && <Icon name="check" className="size-5" />}</span>
              <span className="u-grow" style={{ fontWeight: 700, opacity: done ? 0.5 : 1 }}>{displayName(h.name, lang)}</span>
            </button>
          );
        })}
        {habits && left === 0 && <p className="u-quiet" style={{ paddingBlock: 10 }}>{w("me.none")}</p>}
      </section>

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
        {paired && <button className="u-row" onClick={() => setPan("share")}><Icon name="heart" className="size-6" /><span className="u-grow" style={{ fontWeight: 700 }}>{wt("me.sees")}</span><Icon name="chevronRight" className="size-5" /></button>}
        {push.can && <button className="u-row" disabled={push.on} onClick={() => void push.ask().then((on) => toast("", w(on ? "me.pushOn" : "me.pushNo")))}><Icon name="bell" className="size-6" /><span className="u-grow" style={{ fontWeight: 700 }}>{push.on ? w("me.pushOn") : w("me.push")}</span></button>}
        {more.map(([href, icon, label]) => <Link key={href} href={href} className="u-row"><Icon name={icon} className="size-6" /><span className="u-grow" style={{ fontWeight: 700 }}>{label}</span><Icon name="chevronRight" className="size-5" /></Link>)}
        {paired && <button className="u-row" onClick={() => { setPan("phone"); setCode(null); void us.tryIt(async () => setCode(await newCode("me"))); }}><Icon name="repeat" className="size-6" /><span className="u-grow" style={{ fontWeight: 700 }}>{w("me.phone")}</span></button>}
        {s.phase !== "none" && s.phase !== "loading" && <button className="u-row" style={{ color: "var(--u-coral)" }} onClick={() => setPan("leave")}><Icon name="close" className="size-6" /><span className="u-grow" style={{ fontWeight: 700 }}>{w("me.leave")}</span></button>}
      </section>

      {pan === "sleep" && <SleepPan start={day?.sleep ?? 7.5} close={() => setPan(null)} save={(h) => { void setSleep(today, h); setPan(null); }} text={hoursText} us={us} />}
      <WeightSheet key={kg?.weightKg ?? 0} open={pan === "weight"} onClose={() => setPan(null)} day={today} initialKg={kg?.weightKg ?? settings?.startWeightKg ?? 80} showWaist={false} />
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

function SleepPan({ start, close, save, text, us }: { start: number; close: () => void; save: (h: number) => void; text: (h: number) => string; us: ReturnType<typeof useUs> }) {
  const [h, setH] = useState(start);
  const step = (by: number) => { vibrate("tick"); setH((x) => Math.max(0.5, Math.min(16, x + by))); };
  return (
    <Pan title={us.w("me.sleep")} onClose={close}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", paddingBlock: 12 }}>
        <button className="u-round u-mist" style={{ width: 64, height: 64 }} aria-label="−" onClick={() => step(-0.25)}><Icon name="minus" className="size-7" /></button>
        <div style={{ display: "grid", justifyItems: "center" }}><Bean role={us.myRole} face="sleep" size={84} bust /><b className="u-big u-num" style={{ fontSize: "calc(3.5rem * var(--zh))" }}>{text(h)}</b></div>
        <button className="u-round u-mist" style={{ width: 64, height: 64 }} aria-label="+" onClick={() => step(0.25)}><Icon name="plus" className="size-7" /></button>
      </div>
      <button className="u-btn" onClick={() => save(h)}>{us.w("save")}</button>
    </Pan>
  );
}
