"use client";
import { useEffect, useRef, useState } from "react";
import { formatDayScheduleText, freeClock, isOn, planAt, posOf, pushBack, startPlan, stepsOf } from "@/lib/duo/day";
import { post, unsendPost } from "@/lib/duo/store";
import { ideasLeft, kindOf, KINDS, newThing, putThing, sayIt } from "@/lib/duo/things";
import type { Thing } from "@/lib/duo/types";
import { burst } from "@/lib/burst";
import { toast } from "@/lib/toast";
import { offerUndo } from "@/lib/undo";
import { Icon } from "../../Icon";
import { vibrate } from "../../ui";
import { Bean } from "../Bean";
import { Faces } from "../Jobs";
import { Over } from "../parts";
import type { Us } from "../useUs";
import { Said, useDayPos, Words } from "./DayCard";
import { Edit } from "./Things";

const roleOf = (us: Us, t: Pick<Thing, "who">) => (t.who === "0" || t.who === "1" ? us.s.members.find((m) => m.seat === Number(t.who))?.role : undefined) ?? "both";

/** The sun crosses the sky from the first step to the last, and every step is a light on its way. */
function Sky({ us, steps, pos }: { us: Us; steps: readonly Thing[]; pos: number | null }) {
  const marks = steps.filter((t) => t.clock).map((t) => ({ id: t.id, at: posOf(t.clock!), who: roleOf(us, t) }));
  const from = marks[0]?.at ?? 0, to = Math.max(from + 60, marks.at(-1)?.at ?? 60);
  const xy = (p: number) => { const u = Math.max(0, Math.min(1, (p - from) / (to - from))); return [30 + u * 300, 106 - Math.sin(u * Math.PI) * 76] as const; };
  const sun = xy(isOn(pos) ? pos : from), over = pos !== null && pos >= 1440;
  return (
    <div className="td-sky" aria-hidden>
      <svg viewBox="0 0 360 180" preserveAspectRatio="xMidYMax slice">
        <path d={`M${Array.from({ length: 25 }, (_, i) => xy(from + ((to - from) * i) / 24).map((n) => n.toFixed(1)).join(" ")).join("L")}`} fill="none" stroke="var(--u-cloud)" strokeWidth={5} strokeLinecap="round" strokeDasharray="1 13" />
        {!over && <circle className="td-sun" cx={sun[0]} cy={sun[1]} r={20} fill="var(--u-orb)" />}
        {marks.map((m) => { const [x, y] = xy(m.at); return <circle key={m.id} cx={x} cy={y} r={7} fill={m.who === "bride" ? "#ffc531" : m.who === "groom" ? "#3f7bf6" : "#ff8a6b"} stroke="var(--u-paper)" strokeWidth={3} opacity={pos !== null && m.at < pos - 60 ? 0.5 : 1} />; })}
        <path d="M0 146Q90 116 186 138T360 128V180H0Z" fill="var(--u-grass)" />
      </svg>
      <span className="td-pair"><Bean role={us.theirRole} face={isOn(pos) ? "love" : "happy"} size={86} act={{ key: 1, do: "wave" }} /><Bean role={us.myRole} face={isOn(pos) ? "love" : "happy"} size={86} act={{ key: 1, do: "hop" }} /></span>
    </div>
  );
}

/** The plan of the wedding day, the same on both phones. On the day it follows the clock. */
export function TheDay({ us, close }: { us: Us; close: () => void }) {
  const { s, w, lang, me, them } = us;
  const steps = stepsOf(s.things), pos = useDayPos(us), on = isOn(pos), plan = planAt(steps, pos ?? -1);
  const [edit, setEdit] = useState<Thing | "new" | null>(null);
  const [ideas, setIdeas] = useState(false);
  const [copied, setCopied] = useState(false);
  const [shared, setShared] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [pushing, setPushing] = useState(false);
  const copiedTimer = useRef<number | null>(null);
  useEffect(() => () => { if (copiedTimer.current !== null) window.clearTimeout(copiedTimer.current); }, []);
  const seat = (role: "groom" | "bride") => [me, them].find((m) => m?.role === role)?.seat;
  const left = KINDS.day.flatMap((k) => ideasLeft(k, steps).map((x) => ({ k, x }))), ahead = pos === null ? [] : pushBack(steps, pos);
  const later15 = async () => {
    if (pushing || !ahead.length) return;
    setPushing(true);
    try {
      vibrate("done");
      const was = ahead.map(({ t }) => ({ t, clock: t.clock ?? null }));
      await Promise.all(ahead.map(({ t, clock }) => putThing(t, { clock })));
      const told = await post({ kind: "text", body: w("td.lated"), meta: { day: "late" } });
      offerUndo(w("td.late"), async () => {
        await Promise.all(was.map(({ t, clock }) => putThing(t, { clock })));
        await unsendPost(told);
      });
    } catch {
      toast("⚠️", lang === "ar" ? "تعذر تحديث الجدول" : "Could not update schedule");
    } finally {
      setPushing(false);
    }
  };
  const copySchedule = async () => {
    const body = formatDayScheduleText(steps, `💍 ${w("theday")}`);
    try {
      if (!navigator.clipboard?.writeText) throw new Error("no clipboard");
      await navigator.clipboard.writeText(body);
      setCopied(true);
      if (copiedTimer.current !== null) window.clearTimeout(copiedTimer.current);
      copiedTimer.current = window.setTimeout(() => setCopied(false), 3000);
      vibrate("done");
      toast("📋", lang === "ar" ? "تم نسخ الجدول" : "Schedule copied");
    } catch {
      toast("", lang === "ar" ? "تعذر النسخ" : "Could not copy");
    }
  };
  const shareSchedule = async () => {
    if (shared || sharing) return;
    setSharing(true);
    try {
      const body = formatDayScheduleText(steps, `💍 ${w("theday")}`);
      await post({ kind: "text", body });
      setShared(true);
      vibrate("done");
      toast("💬", lang === "ar" ? "انرسلت للشات" : "Shared to chat");
    } catch {
      toast("⚠️", lang === "ar" ? "تعذر الإرسال" : "Could not share");
    } finally {
      setSharing(false);
    }
  };
  return (
    <Over title={w("theday")} onClose={close} right={<button type="button" className="u-round u-go" aria-label={w("td.add")} onClick={() => { vibrate("tap"); setEdit("new"); }}><Icon name="plus" className="size-7" /></button>}>
      <div className="td-one">
        <Sky us={us} steps={steps} pos={pos} />
        {on && <><Said us={us} /><Words us={us} /></>}
        {!steps.length ? (
          <><p className="u-h2 td-none">{w("td.none")}</p><button type="button" className="u-btn" onClick={(e) => { vibrate("done"); burst(e.currentTarget, us.myRole, 18); startPlan(lang, { groom: seat("groom"), bride: seat("bride") }); }}>{w("td.start")}</button></>
        ) : (
          <>
            <ol className="td-list">
              {steps.map((t) => {
                const now = on && plan.on?.id === t.id, past = pos !== null && !!t.clock && posOf(t.clock) < pos && !now;
                return (
                  <li key={t.id} className="td-row st-paper" data-paper data-who={roleOf(us, t)} data-now={now || undefined} data-past={past || !!t.done_at || undefined}>
                    <button type="button" className="td-what" onClick={() => { vibrate("tap"); setEdit(t); }}>
                      <span className="td-time u-num" dir="ltr">{t.clock ?? "··"}</span>
                      <span className="u-grow"><b dir="auto">{t.title}</b>{now ? <small>{w("td.now")}</small> : on && plan.next?.id === t.id ? <small>{plan.left <= 90 ? w("td.in", { n: plan.left }) : w("td.next")}</small> : t.note && <small dir="auto">{t.note}</small>}</span>
                      {t.who !== null && <Faces us={us} who={t.who === "both" ? "both" : (Number(t.who) as 0 | 1)} size={40} happy={now || !!t.done_at} />}
                    </button>
                    {on && <button type="button" className="td-tick" role="checkbox" aria-checked={!!t.done_at} aria-label={t.title} onClick={(e) => { vibrate(t.done_at ? "off" : "done"); if (!t.done_at) burst(e.currentTarget, us.myRole, 12); void putThing(t, { done: !t.done_at }); }}><span data-on={!!t.done_at || undefined}>{t.done_at && <Icon name="check" className="size-5" />}</span></button>}
                  </li>
                );
              })}
            </ol>
            <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: "0.45rem" }}>
              <button type="button" className="st-chip-btn" data-paper onClick={() => void copySchedule()}>
                {copied ? (lang === "ar" ? "تم النسخ ✓" : "Copied ✓") : (lang === "ar" ? "📋 نسخ الجدول" : "📋 Copy schedule")}
              </button>
              {s.phase === "paired" && (
                <button type="button" className="st-chip-btn" data-paper disabled={shared || sharing} onClick={() => void shareSchedule()}>
                  {shared ? (lang === "ar" ? "انرسلت للشات ✓" : "Shared ✓") : (lang === "ar" ? "💬 إرسال للشات" : "💬 Send to chat")}
                </button>
              )}
            </div>
          </>
        )}
        {on && ahead.length > 0 && <button type="button" className="u-btn u-btn-soft" disabled={pushing} onClick={() => void later15()}><Icon name="clock" className="size-6" />{w("td.late")}</button>}
        {!on && steps.length > 0 && left.length > 0 && (
          <section className="h-part st-paper" data-paper>
            <header><h2 className="u-h2 u-grow">{w("thing.ideas")}</h2><button type="button" className="u-round" aria-expanded={ideas} aria-label={w("thing.ideas")} onClick={() => { vibrate("tick"); setIdeas(!ideas); }}><Icon name="spark" className="size-6" /></button></header>
            {ideas && <div className="h-ideas">{left.map(({ k, x }) => <button key={x[0]} type="button" onClick={() => { vibrate("on"); void newThing("day", sayIt(x, lang), { kind: k.id, clock: x[2], who: "both" }); }}><i aria-hidden>{k.art}</i>{sayIt(x, lang)}</button>)}</div>}
          </section>
        )}
      </div>
      {edit && <Edit key={edit === "new" ? "new" : edit.id} us={us} list="day" t={edit === "new" ? null : edit} kind={edit === "new" ? "ready" : kindOf("day", edit.kind).id} clock={freeClock(steps)} close={() => setEdit(null)} />}
    </Over>
  );
}
