"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { addDays } from "@/lib/dates";
import type { Habit } from "@/lib/db";
import { show } from "@/lib/duo/overlay";
import { holdStill } from "@/lib/feel";
import { displayName } from "@/lib/i18n";
import { openLog } from "@/lib/log";
import { Icon } from "../../Icon";
import { vibrate } from "../../ui";
import { Bean } from "../Bean";
import type { Us } from "../useUs";
import { LOOK, statsOf, useMyDay, type MyDay } from "./data";
import { Rings } from "./Rings";
import { useTick } from "./useTick";

/** How long yesterday can still be put right from Home. */
const RESCUE_UNTIL = 16 * 60;

/** My day, first on Home: three rings, and the next habit on top of the pile, one tap from done. */
export function HomeDay({ us }: { us: Us }) {
  const day = useMyDay(us.today);
  if (!day) return <section className="v-day" aria-busy style={{ minHeight: "18.875rem" }} />;
  if (day.away) return null;
  return (
    <section className="v-day" data-card>
      <Link href="/me" className="v-day-top" onClick={() => vibrate("tick")}>
        <Rings size={112} width={13} gap={3} parts={day.rings.map((r) => ({ id: r.id, v: r.v, hue: LOOK[r.id].hue }))} />
        <span className="v-facts">
          {day.rings.map((r) => <span key={r.id} style={{ color: LOOK[r.id].hue }}><i><Icon name={LOOK[r.id].icon} className="size-5" /></i><b className="u-num" dir="ltr">{r.big}{r.id !== "steps" && <small>/{r.of}</small>}</b><span className="n-hidden">{us.w(`st.${r.id}`)}</span></span>)}
        </span>
        <Icon name="chevronRight" className="size-6" />
      </Link>
      {day.due.length > 0 ? <Pile us={us} day={day} /> : <button className="v-next v-add" onClick={() => { vibrate("tap"); show({ k: "habits", id: "new" }); }}><i aria-hidden>🌱</i><b className="u-grow">{us.w("hab.add")}</b><span className="v-do"><Icon name="plus" className="size-7" /></span></button>}
      {day.missed.length > 0 && day.now < RESCUE_UNTIL && (
        <button className="v-yday" onClick={() => { vibrate("tap"); openLog("habits", addDays(us.today, -1)); }}>
          <span className="u-grow">{us.w("hd.yday")}</span>
          <span aria-hidden>{day.missed.slice(0, 4).map((h) => <i key={h.id}>{h.emoji}</i>)}</span>
          <b className="u-num">{day.missed.length}</b>
        </button>
      )}
    </section>
  );
}

/** The open habits as a pile of cards. A tick sends the top one away and the next is already there. */
function Pile({ us, day }: { us: Us; day: MyDay }) {
  const { w, lang, myRole, today } = us;
  const tick = useTick(us, day);
  const [pick, setPick] = useState<string | null>(null);
  const [gone, setGone] = useState<{ h: Habit; n: number } | null>(null);
  const card = useRef<HTMLDivElement>(null);
  const open = day.due.filter((h) => !day.isDone(h));
  const top = day.due.find((h) => h.id === pick) ?? open[0];
  useEffect(() => {
    if (!gone) return;
    const id = setTimeout(() => setGone(null), 460);
    return () => clearTimeout(id);
  }, [gone]);
  // A done one that was only looked at makes room for the next again.
  const looked = !!pick && !!top && day.isDone(top) && open.length > 0;
  useEffect(() => {
    if (!looked) return;
    const id = setTimeout(() => setPick(null), 4000);
    return () => clearTimeout(id);
  }, [looked, pick]);
  const run = (h: Habit) => statsOf(h, day.days(h), today, day.settings).current;
  const press = (h: Habit) => {
    const on = day.isDone(h);
    void tick(h, card.current?.querySelector(".v-do") ?? null);
    if (!on) { if (!holdStill()) setGone((g) => ({ h, n: (g?.n ?? 0) + 1 })); setPick(null); }
  };
  const face = (h: Habit, on: boolean) => { const n = run(h); return <><i aria-hidden>{h.emoji}</i><span className="u-grow"><b dir="auto">{displayName(h.name, lang)}</b>{n > 1 && <small className="u-num">🔥 {n}</small>}</span><span className="v-do" data-on={on || undefined}><Icon name="check" className="size-8" /></span></>; };
  return (
    <>
      <div className="v-pile" ref={card} data-left={Math.min(3, open.length)}>
        {top ? <button key={top.id} className="v-next" role="checkbox" aria-checked={day.isDone(top)} aria-label={displayName(top.name, lang)} onClick={() => press(top)}>{face(top, day.isDone(top))}</button> : (
          <button className="v-next v-all" onClick={() => { vibrate("tap"); show({ k: "habits" }); }}><b className="u-grow">{w("hab.alldone")}</b><Bean role={myRole} face="star" size={84} bust act={{ key: 1, do: ["party", "dance"] }} /></button>
        )}
        {gone && <div key={gone.n} className="v-next v-gone" aria-hidden>{face(gone.h, true)}</div>}
      </div>
      <div className="v-strip no-scrollbar">
        {day.due.map((h) => { const on = day.isDone(h); return <button key={h.id} aria-label={displayName(h.name, lang)} data-on={on || undefined} aria-pressed={top?.id === h.id} onClick={() => { vibrate("tick"); setPick(h.id); }}><i aria-hidden>{h.emoji}</i>{on && <span className="u-pop"><Icon name="check" className="size-4" /></span>}</button>; })}
      </div>
    </>
  );
}

