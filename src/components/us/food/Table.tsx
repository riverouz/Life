"use client";
/* eslint-disable @next/next/no-img-element -- pictures already on this phone */
import { useLiveQuery } from "dexie-react-hooks";
import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { addDays, formatDay, localDay, type Day } from "@/lib/dates";
import { db, MEAL_SLOTS, type Photo } from "@/lib/db";
import { dishArt, dishShown } from "@/lib/dishNames";
import { show } from "@/lib/duo/overlay";
import { ownThumb } from "@/lib/duo/thumbs";
import type { MealSlot } from "@/lib/duo/types";
import { vibrate } from "@/lib/haptics";
import { useEntries } from "@/lib/hooks";
import { openLog } from "@/lib/log";
import { MEAL_NAME_KIND, MEAL_SKIP_KIND, skippedOf } from "@/lib/meals";
import { dishesOf, eaten, hoursOf, platesOf, TABLE_SLOTS, type Hour, type Plate } from "@/lib/table";
import { weekStartOf } from "@/lib/insights";
import { useSeen } from "@/lib/useSeen";
import { Icon } from "../../Icon";
import { Bean } from "../Bean";
import { DishChips, MealSheet } from "../log/Food";
import { Over } from "../parts";
import type { Us } from "../useUs";

/** Everything noted about food between two days. */
export function usePlates(from: Day, to: Day): Plate[] | undefined {
  const names = useEntries(MEAL_NAME_KIND), skips = useEntries(MEAL_SKIP_KIND);
  const got = useLiveQuery(() => Promise.all([db.photos.where("day").between(from, to, true, true).toArray(), db.meals.where("day").between(from, to, true, true).toArray()]), [from, to]);
  return useMemo(() => got && names && skips && platesOf({
    photos: got[0],
    names: names.flatMap((e) => (typeof e.data.name === "string" && e.data.name && e.day ? [{ day: e.day, slot: e.data.slot as (typeof MEAL_SLOTS)[number], name: e.data.name }] : [])),
    told: new Set(got[1].flatMap((m) => (m.quality != null ? [`${m.day}|${m.slot}`] : []))),
    skipped: new Set(skips.flatMap((e) => skippedOf(e.data).map((x) => `${e.day}|${x}`))),
  }, from, to), [got, names, skips, from, to]);
}

function Small({ photo }: { photo: Photo }) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => { let on = true; void ownThumb(photo.id, photo.blob).then((u) => on && setUrl(u)); return () => { on = false; }; }, [photo.id, photo.blob]);
  return url ? <img src={url} alt="" /> : null;
}
/** A plate from above: its photo, else what the dish looks like, else only that there was one. */
export function Dish({ photo, name, skipped, none, style }: { photo?: Photo | null; name?: string | null; skipped?: boolean; none?: boolean; style?: CSSProperties }) {
  return <i className="dd-dish" style={style} data-in={none ? "none" : skipped ? "skip" : photo ? "photo" : name ? "name" : "told"} aria-hidden>{none ? null : photo ? <Small photo={photo} /> : skipped ? <Icon name="minus" className="size-4" /> : name ? <span>{dishArt(name)}</span> : <Icon name="fork" className="size-5" />}</i>;
}

const week = (end: Day) => Array.from({ length: 7 }, (_, i) => addDays(end, i - 6));
/** The last seven days of plates on the health page, a small pile for each day. Photos are read once it comes near. */
export function TableCard({ us }: { us: Us }) {
  const box = useRef<HTMLDivElement>(null), near = useSeen(box, "500px 0px");
  return <div ref={box} data-card className="lk-card lk-wide dd-card" style={{ "--hue": "var(--v-food)" } as CSSProperties}>{near && <Piles us={us} />}</div>;
}
function Piles({ us }: { us: Us }) {
  const { w, today } = us, days = week(today), plates = usePlates(days[0], today);
  if (!plates) return null;
  const n = eaten(plates).length;
  return (
    <>
      <button data-paper className="lk-cover" aria-label={`${w("table")}: ${w("table.meals", { n })}`} onClick={() => { vibrate("tap"); if (n) show({ k: "table" }); else openLog("food"); }} />
      <div className="lk-head"><span className="v-name"><i><Icon name="fork" className="size-5" /></i>{w("table")}</span></div>
      {n ? <div className="dd-piles" aria-hidden>{days.map((d) => { const mine = eaten(plates).filter((p) => p.day === d).slice(-3); return <span key={d}>{mine.length ? mine.map((p) => <Dish key={p.slot} photo={p.photo} name={p.name} />) : <Dish none />}</span>; })}</div> : <span className="v-plus"><Icon name="plus" className="size-7" /></span>}
      {n > 0 && <p className="v-letters" aria-hidden>{days.map((d) => <span key={d} data-today={d === today || undefined}>{formatDay(d, { weekday: "narrow" })}</span>)}</p>}
    </>
  );
}

const minuteOf = (at: string) => { const d = new Date(at); return { day: localDay(at), minute: d.getHours() * 60 + d.getMinutes() }; };
/** How far back the usual dishes and hours look. */
const BACK = 41;

/** Food, looked back on: a week laid out like a table, the dishes that come most, and when the meals are. */
export function Table({ us, close }: { us: Us; close: () => void }) {
  const { w, today, myRole } = us;
  const [end, setEnd] = useState<Day>(() => addDays(weekStartOf(today), 6)), [open, setOpen] = useState<{ day: Day; slot: MealSlot } | null>(null), [passed, setPassed] = useState<ReadonlySet<string>>(new Set());
  const from = addDays(end, -6), late = usePlates(addDays(today, -BACK), today), shown = usePlates(from, end < today ? end : today);
  const sums = useMemo(() => late && { dishes: dishesOf(late), hours: hoursOf(late, minuteOf, (d) => addDays(d, 1)), blank: late.filter((p) => p.photo && !p.name && p.slot !== "snack" && p.day >= addDays(today, -13)).reverse() }, [late, today]);
  // The one being named stays until it's left, so its chips don't go away under the finger.
  const [naming, setNaming] = useState<string | null>(null);
  const key = (p: Plate) => `${p.day}|${p.slot}`, todo = sums?.blank.filter((p) => !passed.has(key(p))) ?? [], ask = late?.find((p) => key(p) === naming && p.photo) ?? todo[0];
  if (ask && naming !== key(ask)) setNaming(key(ask));
  const go = (by: number) => { vibrate("tick"); setEnd(addDays(end, by * 7)); };
  const right = <button data-paper className="u-round u-go" aria-label={w("log")} onClick={() => { vibrate("tap"); openLog("food"); }}><Icon name="plus" className="size-7" /></button>;
  if (!sums || !shown) return <Over title={w("table")} onClose={close} right={right}><span /></Over>;
  const at = new Map(shown.map((p) => [key(p), p])), eatenShown = eaten(shown), n = eatenShown.length, activeDays = new Set(eatenShown.map((p) => p.day)).size, days = Array.from({ length: 7 }, (_, i) => addDays(from, i)), last = end >= today;
  const label = (x: MealSlot) => w(x === "snack" ? "log.snack" : `slot.${x}`);
  return (
    <Over title={w("table")} onClose={close} right={right}>
      <div className="v-page dd-table" style={{ "--hue": "var(--v-food)" } as CSSProperties}>
        <section className="v-hero dd-week st-paper">
          <header><button data-paper className="u-round" aria-label={w("table.week")} disabled={end < addDays(today, -365)} onClick={() => go(-1)}><Icon name="chevronLeft" className="size-6" /></button><h2 className="u-h2">{formatDay(from, from.slice(0, 7) === end.slice(0, 7) ? { day: "numeric" } : { day: "numeric", month: "short" })} – {formatDay(end, { day: "numeric", month: "short" })}<small>{n ? `${w("table.meals", { n })} · ${activeDays}/7` : w("st.none")}</small></h2><button data-paper className="u-round" aria-label={w("table.next")} disabled={last} onClick={() => go(1)}><Icon name="chevronRight" className="size-6" /></button></header>
          {!last && (
            <div style={{ display: "flex", justifyContent: "center", marginBottom: 8 }}>
              <button type="button" data-paper className="st-chip-btn" onClick={() => { vibrate("tick"); setEnd(addDays(weekStartOf(today), 6)); }}>
                {us.lang === "ar" ? "هذا الأسبوع" : "This week"}
              </button>
            </div>
          )}
          <div className="dd-grid" key={end}>
            <span />{TABLE_SLOTS.map((x) => <small key={x}>{label(x)}</small>)}
            {days.map((d, i) => [
              <b key={d} data-today={d === today || undefined}>{formatDay(d, { weekday: "narrow" })}</b>,
              ...TABLE_SLOTS.map((x) => { const p = at.get(`${d}|${x}`); return <button key={d + x} data-paper disabled={d > today} style={{ "--i": i } as CSSProperties} aria-label={`${formatDay(d, { weekday: "long" })}, ${label(x)}${p?.name ? `: ${dishShown(p.name, us.lang)}` : ""}`} onClick={() => { vibrate("tap"); setOpen({ day: d, slot: x }); }}><Dish photo={p?.photo} name={p?.name} skipped={p?.skipped} none={!p} /></button>; }),
            ])}
          </div>
        </section>

        {ask?.photo && (
          <section className="v-box dd-ask st-paper" key={key(ask)}>
            <Dish photo={ask.photo} />
            <div><h2 className="u-h2">{w("table.name")}</h2><small>{formatDay(ask.day, { weekday: "long" })} · {label(ask.slot)}</small></div>
            <button data-paper className="u-round u-paper" aria-label={w(ask.name ? "done" : "table.skip")} onClick={() => { vibrate("tick"); setPassed((x) => new Set(x).add(key(ask))); setNaming(null); }}><Icon name={ask.name ? "check" : "close"} className="size-5" /></button>
            <DishChips day={ask.day} slot={ask.slot as (typeof MEAL_SLOTS)[number]} />
          </section>
        )}

        {sums.dishes.length > 1 && (
          <section className="v-box st-paper"><h2 className="u-h2">{w("table.often")}</h2>
            <ol className="dd-top">{sums.dishes.slice(0, 5).map((d, i) => <li key={d.key}><Dish photo={d.photo} name={d.name} /><b className="u-grow" dir="auto">{dishShown(d.name, us.lang)}</b><span className="dd-rail"><s style={{ "--v": d.n / sums.dishes[0].n, "--i": i } as CSSProperties} /></span><em className="u-num" dir="ltr">{d.n}×</em></li>)}</ol>
          </section>
        )}
        {sums.hours.length > 0 && <Hours us={us} hours={sums.hours} />}
        {!eaten(late!).length && <div className="hh-none"><Bean role={myRole} face="yum" size={132} touch /><h2 className="u-h2">{w("table.none")}</h2></div>}
      </div>
      {open && <MealSheet us={us} day={open.day} slot={open.slot} close={() => setOpen(null)} />}
    </Over>
  );
}

const hour = (m: number) => `${Math.floor(m / 60) % 24}:${String(m % 60).padStart(2, "0")}`;
/** The day from six in the morning to two at night, with a dot for every photo of a meal, the usual hour named, and daily eating window. */
function Hours({ us, hours }: { us: Us; hours: Hour[] }) {
  const { w, lang } = us, A = 6 * 60, B = 26 * 60, at = (m: number) => Math.min(1, Math.max(0, (m - A) / (B - A)));
  const first = hours.length >= 2 ? Math.min(...hours.map((h) => h.usual)) : null;
  const last = hours.length >= 2 ? Math.max(...hours.map((h) => h.usual)) : null;
  const span = first != null && last != null && last > first ? Math.round(((last - first) / 60) * 10) / 10 : null;
  return (
    <section className="v-box dd-hours st-paper"><h2 className="u-h2">{w("table.when")}</h2>
      {span != null && first != null && last != null && (
        <p className="u-quiet u-num" dir="ltr" style={{ marginBottom: 8, fontWeight: 700, fontSize: "0.875rem" }}>
          {hour(Math.round(first / 5) * 5)} → {hour(Math.round(last / 5) * 5)} · {span}h {lang === "ar" ? "فترة الأكل" : "eating window"}
        </p>
      )}
      {hours.map((h) => (
        <div key={h.slot}><b>{w(`slot.${h.slot}`)}</b><span className="dd-line" aria-hidden>{h.all.map((m, i) => <i key={i} style={{ "--at": at(m) } as CSSProperties} />)}<s style={{ "--at": at(h.usual) } as CSSProperties} /></span><em className="u-num" dir="ltr">{hour(Math.round(h.usual / 5) * 5)}</em></div>
      ))}
    </section>
  );
}
