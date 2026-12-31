"use client";
import { useState, type CSSProperties } from "react";
import { toggleHabit } from "@/lib/actions";
import { addDays, formatDay, type Day } from "@/lib/dates";
import type { Habit } from "@/lib/db";
import { putEntry, removeEntry } from "@/lib/entries";
import { show } from "@/lib/duo/overlay";
import { vibrate } from "@/lib/haptics";
import { EMPTY_DAYS, useDoneDays, useEntries, useHabits, useSettings } from "@/lib/hooks";
import { displayName } from "@/lib/i18n";
import { isDue, scheduleOf } from "@/lib/schedule";
import { suppTip } from "@/lib/suppTips";
import { lastsUntil, LOW, readStock, servingsLeft } from "@/lib/supply";
import { toast } from "@/lib/toast";
import { offerUndo } from "@/lib/undo";
import { Icon } from "../../Icon";
import { Num } from "../log/Stepper";
import { Over, Pan } from "../parts";
import type { Us } from "../useUs";

/** Each supplement with what is left of it, where that was counted, and the day it lasts until. */
export function useShelf(today: Day) {
  const settings = useSettings(), lists = useHabits(), done = useDoneDays(), stocks = useEntries("stock");
  if (!settings || !lists || !done || !stocks) return null;
  if (!settings.supplementsEnabled) return [];
  return lists.supplements.map((h) => {
    const s = readStock(stocks.find((e) => e.id === `stock-${h.id}`)?.data), took = done.get(h.id) ?? EMPTY_DAYS, left = s ? servingsLeft(s, took) : null;
    return { h, took, left, of: s?.count ?? 0, till: left ? lastsUntil(left, scheduleOf(h), took, today) : null };
  });
}
type Jar = NonNullable<ReturnType<typeof useShelf>>[number];

/** Put away what's left, by its new count. Counted today before today's was taken, that one still comes off. */
const count = (h: Habit, n: number, took: ReadonlySet<Day>, today: Day) => (n > 0 ? putEntry({ id: `stock-${h.id}`, kind: "stock", day: today, data: { count: Math.min(999, n + (took.has(today) ? 1 : 0)), since: today } }) : removeEntry(`stock-${h.id}`));

/** A tub that empties as it's used. */
function Tub({ v, low, art }: { v: number | null; low: boolean; art: string }) {
  return <span className="dd-tub" data-low={low || undefined} data-new={v === null || undefined}><s style={{ "--v": v ?? 0 } as CSSProperties} /><i aria-hidden>{art}</i></span>;
}

/** All of them on one shelf: the week's ticks, how full each tub is, and when it runs out. */
export function Shelf({ us, close }: { us: Us; close: () => void }) {
  const { w, lang, today } = us, ar = lang === "ar", jars = useShelf(today), [open, setOpen] = useState<string | null>(null);
  const right = <button data-paper className="u-round u-go" aria-label={w("hab.add")} onClick={() => { vibrate("tap"); show({ k: "habits", id: "new" }); }}><Icon name="plus" className="size-7" /></button>;
  const one = jars?.find((x) => x.h.id === open), days = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));
  const dueToday = (jars ?? []).filter((x) => isDue(scheduleOf(x.h), today));
  const untickedDue = dueToday.filter((x) => !x.took.has(today));
  const takenCount = dueToday.length - untickedDue.length;
  const takeAllDue = async () => {
    const ids = untickedDue.map((x) => x.h.id);
    if (!ids.length) return;
    vibrate("done");
    for (const id of ids) await toggleHabit(id, today);
    offerUndo(ar ? "مكملات اليوم" : "Today's supplements", async () => {
      for (const id of ids) await toggleHabit(id, today);
    });
    toast("💊", ar ? `تم أخذ ${ids.length} مكملات` : `Took ${ids.length} due today`);
  };
  return (
    <Over title={w("shelf")} onClose={close} right={right}>
      <div className="v-page dd-shelf">
        {dueToday.length > 0 && (
          <div className="st-paper st-shelf-sum">
            <span className="u-grow">
              <small className="st-micro">{ar ? "مكملات اليوم" : "Today's supplements"}</small>
              <b className="u-num" style={{ display: "block" }}>{takenCount} / {dueToday.length}</b>
            </span>
            {untickedDue.length >= 2 && (
              <button type="button" data-paper className="st-chip-btn" data-primary onClick={() => void takeAllDue()}>
                {ar ? "خذ مكملات اليوم" : "Take due today"}
              </button>
            )}
          </div>
        )}
        {jars?.map((x) => { const plan = scheduleOf(x.h), tip = suppTip(x.h.name), low = x.left !== null && x.left <= LOW; return (
          <article key={x.h.id} className="st-paper">
            <header><button data-paper aria-label={`${w("shelf.count")} ${displayName(x.h.name, lang)}`} onClick={() => { vibrate("tap"); setOpen(x.h.id); }}><Tub v={x.left === null ? null : Math.min(1, x.left / Math.max(30, x.of))} low={low} art={x.h.emoji} /></button>
              <button data-paper className="u-grow" onClick={() => { vibrate("tap"); setOpen(x.h.id); }}><h2 className="u-h2" dir="auto">{displayName(x.h.name, lang)}</h2><small data-low={low || undefined}>{x.left === null ? w("shelf.set") : !x.left ? w("shelf.none") : <><b className="u-num">{x.left}</b> {w("shelf.left")}{x.till && <> · {w("shelf.till", { d: formatDay(x.till, { day: "numeric", month: "short" }) })}</>}</>}</small></button></header>
            <div className="hb-seven">{days.map((d) => { const on = x.took.has(d), due = isDue(plan, d); return <button key={d} data-paper data-is={on ? "done" : due ? "open" : "off"} data-today={d === today || undefined} aria-pressed={on} aria-label={`${displayName(x.h.name, lang)}, ${formatDay(d, { weekday: "long", day: "numeric", month: "long" })}`} onClick={() => { vibrate(on ? "off" : "done"); void toggleHabit(x.h.id, d); }}><span>{formatDay(d, { weekday: "narrow" })}</span><i>{on && <Icon name="check" className="size-5" />}</i></button>; })}</div>
            {tip && <p>{lang === "ar" ? tip.ar : tip.en}</p>}
          </article>); })}
        {jars?.some((x) => suppTip(x.h.name)) && <p className="hh-note"><Icon name="spark" className="size-6" />{w("shelf.ask")}</p>}
      </div>
      {one && <Refill us={us} jar={one} close={() => setOpen(null)} />}
    </Over>
  );
}

/** How many are left, by plus and minus, or a whole new tub at once. */
export function Refill({ us, jar, close }: { us: Us; jar: Jar; close: () => void }) {
  const { w, lang, today } = us, left = jar.left ?? 0, put = (n: number) => void count(jar.h, Math.min(999, Math.max(0, n)), jar.took, today);
  return (
    <Pan title={<bdi>{displayName(jar.h.name, lang)}</bdi>} onClose={close}>
      <div className="hh-aim">
        <Num
          wide
          icon="box"
          title={w("shelf.count")}
          value={String(left)}
          tone="u-mist"
          onMinus={left > 0 ? () => put(left - 1) : null}
          onPlus={() => put(left + 1)}
          slide={{ at: left, by: 5, min: 0, max: 360, long: 6, show: (v) => String(Math.round(v)), put: (v) => put(Math.round(v)) }}
        />
        <h3 className="u-h2">{w("shelf.add")}</h3>
        <div className="dd-tubs">{[30, 60, 90].map((n) => (
          <button
            key={n}
            data-paper
            className="u-chip"
            onClick={() => {
              const prev = left;
              vibrate("done");
              put(left + n);
              offerUndo(displayName(jar.h.name, lang), async () => {
                await count(jar.h, prev, jar.took, today);
              });
            }}
          >
            <b className="u-num" dir="ltr">+{n}</b>
          </button>
        ))}</div>
        {jar.till && <p><Icon name="calendar" className="size-6" /><span className="u-grow">{w("shelf.till", { d: formatDay(jar.till, { weekday: "long", day: "numeric", month: "long" }) })}</span></p>}
        <button data-paper className="u-btn" onClick={close}>{w("done")}</button>
      </div>
    </Pan>
  );
}

/** A tub about to run out says so once, under the habits. Nothing while there is enough. */
export function LowTubs({ us }: { us: Us }) {
  const { w, lang, today } = us, jars = useShelf(today), [open, setOpen] = useState<string | null>(null);
  const low = (jars ?? []).filter((x) => x.left !== null && x.left <= LOW), one = jars?.find((x) => x.h.id === open);
  return (
    <>
      {low.map((x) => <button key={x.h.id} data-paper className="dd-low" onClick={() => { vibrate("tap"); setOpen(x.h.id); }}><Tub v={x.left! / Math.max(30, x.of)} low art={x.h.emoji} /><span className="u-grow"><b dir="auto">{displayName(x.h.name, lang)}</b><small>{!x.left || !x.till ? w("shelf.none") : w("shelf.till", { d: formatDay(x.till, { weekday: "long", day: "numeric", month: "long" }) })}</small></span><Icon name="plus" className="size-6" /></button>)}
      {one && <Refill us={us} jar={one} close={() => setOpen(null)} />}
    </>
  );
}
