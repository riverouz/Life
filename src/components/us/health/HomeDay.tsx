"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { updateSettings } from "@/lib/actions";
import { addDays, formatDay } from "@/lib/dates";
import type { Habit } from "@/lib/db";
import { sharedNow } from "@/lib/duo/habits";
import { show } from "@/lib/duo/overlay";
import { EVENING_KIND, eveningOf } from "@/lib/evening";
import { holdStill } from "@/lib/feel";
import { useEntries } from "@/lib/hooks";
import { displayName } from "@/lib/i18n";
import { openLog } from "@/lib/log";
import { offerUndo } from "@/lib/undo";
import { Icon } from "../../Icon";
import { vibrate } from "../../ui";
import { Bean } from "../Bean";
import { TwoStrip } from "../habits/TwoStrip";
import { Moon } from "../night/art";
import type { Us } from "../useUs";
import { boxed, LOOK, statsOf, useMyDay, type MyDay } from "./data";
import { Peek } from "./Peek";
import { Rings } from "./Rings";
import { useTick } from "./useTick";
import { updateWidget } from "@/lib/widget";

/** How long yesterday can still be put right from Home. */
const RESCUE_UNTIL = 16 * 60;

/** My day, first on Home: three rings, and the next habit on top of the pile, one tap from done. */
export function HomeDay({ us }: { us: Us }) {
  const all = useMyDay(us.today), two = sharedNow(us.s).map((h) => h.id);
  // What the two keep together has a line of its own under the pile.
  const own = all && { ...all, pile: all.pile.filter((h) => !two.includes(h.id)) }, box = own && boxed(own.pile);
  const day = own && box && (box.boxes.size ? { ...own, pile: box.pile, isDone: (h: Habit) => box.boxes.get(h.id)?.every(own.isDone) ?? own.isDone(h) } : own);
  // The countdown widget on the phone's own home screen shows the same numbers.
  useEffect(() => { if (day && us.wedding) updateWidget({ wedding: us.wedding, lang: us.lang, done: day.did, total: day.due.length, water: Number(day.rings[2].big), waterGoal: day.settings.waterGoal ?? 0 }); }, [all, us.wedding, us.lang]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!day) return <section className="v-day" aria-busy style={{ minHeight: "18.875rem" }} />;
  if (day.away) return <Away us={us} from={day.settings.awayFrom} until={day.settings.awayUntil} />;
  return (
    <section className="v-day" data-card>
      <Peek day={day} watch=".v-day-top" />
      <Link href="/me" data-paper className="v-day-top" onClick={() => vibrate("tick")}>
        <Rings size={112} width={13} gap={3} parts={day.rings.map((r) => ({ id: r.id, v: r.v, hue: LOOK[r.id].hue }))} />
        <span className="v-facts">
          {day.rings.map((r) => <span key={r.id} style={{ color: LOOK[r.id].hue }}><i><Icon name={LOOK[r.id].icon} className="size-5" /></i><b className="u-num" dir="ltr">{r.big}{r.id !== "steps" && <small>/{r.of}</small>}</b><span className="n-hidden">{us.w(`st.${r.id}`)}</span></span>)}
        </span>
        <Icon name="chevronRight" className="size-6" />
      </Link>
      {day.pile.length > 0 ? <Pile us={us} day={day} boxes={box!.boxes} rest={all!.pile.some((h) => two.includes(h.id) && !day.isDone(h))} /> : !two.length && <button type="button" data-paper className="v-next v-add" onClick={() => { vibrate("tap"); show({ k: "habits", id: "new" }); }}><i aria-hidden>🌱</i><b className="u-grow">{us.w("hab.add")}</b><span className="v-do"><Icon name="plus" className="size-7" /></span></button>}
      <TwoStrip us={us} />
      {day.missed.length > 0 && day.now < RESCUE_UNTIL && (
        <button type="button" data-paper className="v-yday" onClick={() => { vibrate("tap"); openLog("habits", addDays(us.today, -1)); }}>
          <span className="u-grow">{us.w("hd.yday")}</span>
          <span aria-hidden>{day.missed.slice(0, 4).map((h) => <i key={h.id}>{h.emoji}</i>)}</span>
          <b className="u-num">{day.missed.length}</b>
        </button>
      )}
      <EveningDoor us={us} day={all!} />
    </section>
  );
}

/** From half past seven until it's done: the way to close the day. */
function EveningDoor({ us, day }: { us: Us; day: MyDay }) {
  const rows = useEntries(EVENING_KIND), of = eveningOf(us.today, day.now);
  if (!of || !rows || rows.some((e) => e.day === of)) return null;
  const left = of === us.today ? day.pile.filter((h) => !day.isDone(h)).length : day.missed.length;
  return (
    <button type="button" data-paper className="k-door" onClick={() => { vibrate("tap"); show({ k: "evening" }); }}>
      <svg viewBox="0 0 64 52" width={56} aria-hidden><Moon x={26} y={26} r={19} /><circle cx={52} cy={12} r={2.5} fill="#fff1c2" /><circle cx={56} cy={34} r={2} fill="#fff1c2" /></svg>
      <b className="u-grow">{us.w("eve")}</b>{left > 0 && <span className="u-num">{left}</span>}<Icon name="chevronRight" className="size-6" />
    </button>
  );
}

/** Nothing is asked for while away. The way back is here, not in the settings. */
export function Away({ us, from = null, until }: { us: Us; from?: string | null; until: string | null }) {
  return (
    <section className="v-day k-away"><Bean role={us.myRole} face="cool" size={76} bust touch /><b className="u-grow">{us.w("away.on", { day: until ? formatDay(until, { weekday: "long", day: "numeric", month: "long" }) : "" })}</b><button type="button" data-paper className="u-btn u-btn-sm" onClick={() => { vibrate("done"); void updateSettings({ awayFrom: null, awayUntil: null }); offerUndo("", async () => { await updateSettings({ awayFrom: from ?? null, awayUntil: until }); }); }}>{us.w("away.back")}</button></section>
  );
}

/** The open habits as a pile of cards. A tick sends the top one away and the next is already there. */
function Pile({ us, day, boxes, rest }: { us: Us; day: MyDay; /** Several under one card, by its id. */ boxes: ReadonlyMap<string, Habit[]>; /** A shared habit is still open below. */ rest: boolean }) {
  const { w, lang, myRole, today } = us;
  const one = useTick(us, day);
  // A box is ticked as a whole: what is still open in it, or all of it back again.
  const tick = (h: Habit, from: Element | null) => { const box = boxes.get(h.id); return box ? Promise.all((day.isDone(h) ? box : box.filter((x) => !day.isDone(x))).map((x) => one(x, from))) : one(h, from); };
  const name = (h: Habit) => boxes.get(h.id)?.map((x) => displayName(x.name, lang)).join(lang === "ar" ? "، " : ", ") ?? displayName(h.name, lang);
  const [pick, setPick] = useState<string | null>(null);
  const [gone, setGone] = useState<{ h: Habit; n: number } | null>(null);
  const card = useRef<HTMLDivElement>(null);
  const open = day.pile.filter((h) => !day.isDone(h));
  const top = day.pile.find((h) => h.id === pick) ?? open[0];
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
  const face = (h: Habit, on: boolean) => { const n = boxes.has(h.id) ? 0 : run(h), at = day.once.get(h.id)?.time; return <><i aria-hidden>{h.emoji}</i><span className="u-grow"><b dir="auto">{name(h)}</b>{n > 1 ? <small className="u-num">🔥 {n}</small> : at ? <small className="u-num" dir="ltr">{at}</small> : null}</span><span className="v-do" data-on={on || undefined}><Icon name="check" className="size-8" /></span></>; };
  return (
    <>
      <div className="v-pile" ref={card} data-left={Math.min(3, open.length)}>
        {top ? <button key={top.id} type="button" data-paper className="v-next" role="checkbox" aria-checked={day.isDone(top)} aria-label={name(top)} onClick={() => press(top)}>{face(top, day.isDone(top))}</button> : rest ? null : (
          <button type="button" data-paper className="v-next v-all" onClick={() => { vibrate("tap"); show({ k: "habits" }); }}><b className="u-grow">{w("hab.alldone")}</b><Bean role={myRole} face="star" size={84} bust act={{ key: 1, do: ["party", "dance"] }} /></button>
        )}
        {gone && <div key={gone.n} className="v-next v-gone" aria-hidden>{face(gone.h, true)}</div>}
      </div>
      <div className="v-strip no-scrollbar">
        {day.pile.map((h) => { const on = day.isDone(h); return <button key={h.id} type="button" data-paper aria-label={name(h)} data-on={on || undefined} aria-pressed={top?.id === h.id} data-first={day.first === h.id || undefined} onClick={() => { vibrate("tick"); setPick(h.id); }}><i aria-hidden>{h.emoji}</i>{on && <span className="u-pop"><Icon name="check" className="size-4" /></span>}</button>; })}
      </div>
    </>
  );
}

