"use client";
import { useEffect, useState } from "react";
import { nowMinIn } from "@/lib/care";
import { DEFAULT_TZ, todayIn } from "@/lib/dates";
import { DAY_WORDS, freeClock, isOn, nowPos, planAt, posOf, pushBack, startPlan, stepsOf, type DayWord } from "@/lib/duo/day";
import { show } from "@/lib/duo/overlay";
import { post, unsendPost } from "@/lib/duo/store";
import { ideasLeft, kindOf, KINDS, newThing, putThing, sayIt } from "@/lib/duo/things";
import type { Thing } from "@/lib/duo/types";
import { burst } from "@/lib/burst";
import { useSettings } from "@/lib/hooks";
import { offerUndo } from "@/lib/undo";
import { Icon } from "../../Icon";
import { vibrate } from "../../ui";
import { Bean } from "../Bean";
import { Faces } from "../Jobs";
import { Over } from "../parts";
import type { Us } from "../useUs";
import { RingsArt } from "./art";
import { Edit } from "./Things";

const roleOf = (us: Us, t: Pick<Thing, "who">) => (t.who === "0" || t.who === "1" ? us.s.members.find((m) => m.seat === Number(t.who))?.role : undefined) ?? "both";

/** How far into the wedding day it is, in minutes. Null until the page is on the phone, or without a date. */
export function useDayPos({ wedding }: Us): number | null {
  const tz = useSettings()?.timezone ?? DEFAULT_TZ;
  const [pos, setPos] = useState<number | null>(null);
  useEffect(() => {
    if (!wedding) return;
    const tick = () => setPos(nowPos(todayIn(tz), wedding, nowMinIn(tz)));
    tick();
    const id = setInterval(tick, 15_000);
    document.addEventListener("visibilitychange", tick);
    return () => { clearInterval(id); document.removeEventListener("visibilitychange", tick); };
  }, [tz, wedding]);
  return wedding ? pos : null;
}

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

/** Three short things to say, for a day with no time to write. */
function Words({ us }: { us: Us }) {
  const { s, w } = us;
  const mine = s.posts.filter((p) => p.author === s.me && !p.gone_at && typeof p.meta.day === "string").at(-1)?.meta.day;
  const say = (k: DayWord, el: Element) => { vibrate("confirm"); burst(el, us.myRole, 12); void post({ kind: "text", body: w(`td.${k}`), meta: { day: k } }); };
  return <div className="td-words">{DAY_WORDS.map((k) => <button key={k} className="u-chip" aria-pressed={mine === k} onClick={(e) => say(k, e.currentTarget)}>{w(`td.${k}`)}</button>)}</div>;
}

/** What the other one said last in those words, for as long as it is news. */
function Said({ us }: { us: Us }) {
  const [now, setNow] = useState(0);
  useEffect(() => { const tick = () => setNow(Date.now()); const id = setTimeout(tick, 0), every = setInterval(tick, 60_000); return () => { clearTimeout(id); clearInterval(every); }; }, [us.s.posts]);
  const p = us.s.posts.filter((x) => x.author !== us.s.me && !x.gone_at && typeof x.meta.day === "string").at(-1);
  if (!p || !now || now - Date.parse(p.created_at) > 6 * 3_600_000) return null;
  return <p key={p.id} className="td-said"><Bean role={us.theirRole} face={p.meta.day === "see" ? "love" : p.meta.day === "way" ? "laugh" : "star"} size={56} bust /><span className="u-pop" dir="auto">{p.body}</span></p>;
}

/** The plan of the wedding day, the same on both phones. On the day it follows the clock. */
export function TheDay({ us, close }: { us: Us; close: () => void }) {
  const { s, w, lang, me, them } = us;
  const steps = stepsOf(s.things), pos = useDayPos(us), on = isOn(pos), plan = planAt(steps, pos ?? -1);
  const [edit, setEdit] = useState<Thing | "new" | null>(null);
  const [ideas, setIdeas] = useState(false);
  const seat = (role: "groom" | "bride") => [me, them].find((m) => m?.role === role)?.seat;
  const left = KINDS.day.flatMap((k) => ideasLeft(k, steps).map((x) => ({ k, x }))), ahead = pos === null ? [] : pushBack(steps, pos);
  const later15 = async () => {
    vibrate("done");
    const was = ahead.map(({ t }) => ({ t, clock: t.clock ?? null }));
    for (const { t, clock } of ahead) void putThing(t, { clock });
    const told = await post({ kind: "text", body: w("td.lated"), meta: { day: "late" } });
    offerUndo(w("td.late"), async () => { for (const { t, clock } of was) void putThing(t, { clock }); await unsendPost(told); });
  };
  return (
    <Over title={w("theday")} onClose={close} right={<button className="u-round u-go" aria-label={w("td.add")} onClick={() => { vibrate("tap"); setEdit("new"); }}><Icon name="plus" className="size-7" /></button>}>
      <div className="td-one">
        <Sky us={us} steps={steps} pos={pos} />
        {on && <><Said us={us} /><Words us={us} /></>}
        {!steps.length ? (
          <><p className="u-h2 td-none">{w("td.none")}</p><button className="u-btn" onClick={(e) => { vibrate("done"); burst(e.currentTarget, us.myRole, 18); startPlan(lang, { groom: seat("groom"), bride: seat("bride") }); }}>{w("td.start")}</button></>
        ) : (
          <ol className="td-list">
            {steps.map((t) => {
              const now = on && plan.on?.id === t.id, past = pos !== null && !!t.clock && posOf(t.clock) < pos && !now;
              return (
                <li key={t.id} className="td-row" data-who={roleOf(us, t)} data-now={now || undefined} data-past={past || !!t.done_at || undefined}>
                  <button className="td-what" onClick={() => { vibrate("tap"); setEdit(t); }}>
                    <span className="td-time u-num" dir="ltr">{t.clock ?? "··"}</span>
                    <span className="u-grow"><b dir="auto">{t.title}</b>{now ? <small>{w("td.now")}</small> : on && plan.next?.id === t.id ? <small>{plan.left <= 90 ? w("td.in", { n: plan.left }) : w("td.next")}</small> : t.note && <small dir="auto">{t.note}</small>}</span>
                    {t.who !== null && <Faces us={us} who={t.who === "both" ? "both" : (Number(t.who) as 0 | 1)} size={40} happy={now || !!t.done_at} />}
                  </button>
                  {on && <button className="td-tick" role="checkbox" aria-checked={!!t.done_at} aria-label={t.title} onClick={(e) => { vibrate(t.done_at ? "off" : "done"); if (!t.done_at) burst(e.currentTarget, us.myRole, 12); void putThing(t, { done: !t.done_at }); }}><span data-on={!!t.done_at || undefined}>{t.done_at && <Icon name="check" className="size-5" />}</span></button>}
                </li>
              );
            })}
          </ol>
        )}
        {on && ahead.length > 0 && <button className="u-btn u-btn-soft" onClick={() => void later15()}><Icon name="clock" className="size-6" />{w("td.late")}</button>}
        {!on && steps.length > 0 && left.length > 0 && (
          <section className="h-part">
            <header><h2 className="u-h2 u-grow">{w("thing.ideas")}</h2><button className="u-round" aria-expanded={ideas} aria-label={w("thing.ideas")} onClick={() => { vibrate("tick"); setIdeas(!ideas); }}><Icon name="spark" className="size-6" /></button></header>
            {ideas && <div className="h-ideas">{left.map(({ k, x }) => <button key={x[0]} onClick={() => { vibrate("on"); void newThing("day", sayIt(x, lang), { kind: k.id, clock: x[2], who: "both" }); }}><i aria-hidden>{k.art}</i>{sayIt(x, lang)}</button>)}</div>}
          </section>
        )}
      </div>
      {edit && <Edit key={edit === "new" ? "new" : edit.id} us={us} list="day" t={edit === "new" ? null : edit} kind={edit === "new" ? "ready" : kindOf("day", edit.kind).id} clock={freeClock(steps)} close={() => setEdit(null)} />}
    </Over>
  );
}

/** On Home: a line in the week before, and on the day itself what is on, what is next, and a word for the other one. */
export function DayCard({ us }: { us: Us }) {
  const { s, w } = us;
  const pos = useDayPos(us), steps = stepsOf(s.things);
  if (pos === null || !us.them || pos >= 1440 || pos < -7 * 1440) return null;
  const go = () => { vibrate("tap"); show({ k: "theday" }); };
  if (!isOn(pos)) return (
    <button className="td-near u-coral" onClick={go}>
      <RingsArt size={52} />
      <span className="u-grow"><b>{w("td.plan")}</b><small dir="auto">{steps.length ? <><span className="u-num" dir="ltr">{steps[0].clock}</span> {steps[0].title}</> : w("td.start")}</small></span>
      <Icon name="chevronRight" className="size-6" />
    </button>
  );
  const { on, next, left } = planAt(steps, pos), lead = on ?? next;
  return (
    <section className="td-card u-coral">
      <button className="td-head" onClick={go}>
        <span className="u-grow">
          <small>{w(on ? "td.now" : next ? "td.next" : "theday")}</small>
          <b className="u-h" dir="auto">{lead?.title ?? w(steps.length ? "td.over" : "td.start")}</b>
          {lead?.note && <small dir="auto">{lead.note}</small>}
        </span>
        {lead?.clock && <span className="u-num td-big" dir="ltr">{lead.clock}</span>}
      </button>
      {on && next && <button className="td-next" onClick={go}><span className="u-num" dir="ltr">{next.clock}</span><b className="u-grow" dir="auto">{next.title}</b>{left <= 90 && <small>{w("td.in", { n: left })}</small>}</button>}
      <Said us={us} />
      <Words us={us} />
    </section>
  );
}
