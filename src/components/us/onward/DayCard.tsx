"use client";
import { useEffect, useState } from "react";
import { burst } from "@/lib/burst";
import { nowMinIn } from "@/lib/care";
import { DEFAULT_TZ, todayIn } from "@/lib/dates";
import { DAY_WORDS, isOn, nowPos, planAt, posOf, stepsOf, type DayWord } from "@/lib/duo/day";
import { show } from "@/lib/duo/overlay";
import { post } from "@/lib/duo/store";
import { useSettings } from "@/lib/hooks";
import { Icon } from "../../Icon";
import { vibrate } from "../../ui";
import { Bean } from "../Bean";
import type { Us } from "../useUs";
import { RingsArt } from "./art";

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

/** Three short things to say, for a day with no time to write. */
export function Words({ us }: { us: Us }) {
  const { s, w } = us;
  const mine = s.posts.filter((p) => p.author === s.me && !p.gone_at && typeof p.meta.day === "string").at(-1)?.meta.day;
  const say = (k: DayWord, el: Element) => { vibrate("confirm"); burst(el, us.myRole, 12); void post({ kind: "text", body: w(`td.${k}`), meta: { day: k } }); };
  return <div className="td-words">{DAY_WORDS.map((k) => <button key={k} data-paper className="u-chip" aria-pressed={mine === k} onClick={(e) => say(k, e.currentTarget)}>{w(`td.${k}`)}</button>)}</div>;
}

/** What the other one said last in those words, for as long as it is news. */
export function Said({ us }: { us: Us }) {
  const [now, setNow] = useState(0);
  useEffect(() => { const tick = () => setNow(Date.now()); const id = setTimeout(tick, 0), every = setInterval(tick, 60_000); return () => { clearTimeout(id); clearInterval(every); }; }, [us.s.posts]);
  const p = us.s.posts.filter((x) => x.author !== us.s.me && !x.gone_at && typeof x.meta.day === "string").at(-1);
  if (!p || !now || now - Date.parse(p.created_at) > 6 * 3_600_000) return null;
  return <p key={p.id} className="td-said"><Bean role={us.theirRole} face={p.meta.day === "see" ? "love" : p.meta.day === "way" ? "laugh" : "star"} size={56} bust /><span className="u-pop" dir="auto">{p.body}</span></p>;
}

/** On Home: a line among the wedding things for two months. On the day itself, at the top, what is on, what is next, and a word for the other one. */
export function DayCard({ us, far = false }: { us: Us; /** The place further down, for every day before it. */ far?: boolean }) {
  const { s, w } = us;
  const pos = useDayPos(us), steps = stepsOf(s.things);
  if (pos === null || !us.them || pos >= 1440 || pos < -60 * 1440 || far === isOn(pos)) return null;
  const go = () => { vibrate("tap"); show({ k: "theday" }); };
  if (!isOn(pos)) return (
    <button data-paper className="td-near u-coral" onClick={go}>
      <RingsArt size={52} />
      <span className="u-grow"><b>{w("td.plan")}</b><small dir="auto">{steps.length ? <><span className="u-num" dir="ltr">{steps[0].clock}</span> {steps[0].title}</> : w("td.start")}</small></span>
      <Icon name="chevronRight" className="size-6" />
    </button>
  );
  const { on, next, left } = planAt(steps, pos), lead = on ?? next;
  const reached = steps.filter((st) => !!st.clock && posOf(st.clock) <= pos).length;
  return (
    <section className="td-card u-coral">
      <button data-paper className="td-head" onClick={go}>
        <span className="u-grow">
          <small>{w(on ? "td.now" : next ? "td.next" : "theday")}{steps.length > 0 && <span className="u-num" dir="ltr"> · {reached}/{steps.length}</span>}</small>
          <b className="u-h" dir="auto">{lead?.title ?? w(steps.length ? "td.over" : "td.start")}</b>
          {lead?.note && <small dir="auto">{lead.note}</small>}
        </span>
        {lead?.clock && <span className="u-num td-big" dir="ltr">{lead.clock}</span>}
      </button>
      {on && next && <button data-paper className="td-next" onClick={go}><span className="u-num" dir="ltr">{next.clock}</span><b className="u-grow" dir="auto">{next.title}</b>{left <= 90 && <small>{w("td.in", { n: left })}</small>}</button>}
      <Said us={us} />
      <Words us={us} />
    </section>
  );
}
