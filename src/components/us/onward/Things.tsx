"use client";
import { useState } from "react";
import { addDays, daysBetween, formatDay } from "@/lib/dates";
import { useDraft } from "@/lib/drafts";
import { fold } from "@/lib/duo/chat";
import { countForm } from "@/lib/duo/copy";
import { ideasLeft, kindOf, KINDS, newThing, putThing, sayIt, thingsOf } from "@/lib/duo/things";
import { later, peekDuo } from "@/lib/duo/store";
import type { Thing, ThingList } from "@/lib/duo/types";
import { burst } from "@/lib/burst";
import { offerUndo } from "@/lib/undo";
import { Icon } from "../../Icon";
import { nextTabId } from "../../Segments";
import { vibrate } from "../../ui";
import { Bean } from "../Bean";
import { Faces, whoName } from "../Jobs";
import { Count, Over, Pan } from "../parts";
import type { Us } from "../useUs";
import { HouseArt, SeaArt } from "./art";

type Who = 0 | 1 | "both";
const whoOf = (t: Pick<Thing, "who">): Who | null => (t.who === null ? null : t.who === "both" ? "both" : (Number(t.who) as 0 | 1));

/** One list the two share, in its parts: ticked by either, with ideas for what's easily forgotten. */
function ThingsList({ us, list }: { us: Us; list: ThingList }) {
  const { s, w, lang, myRole } = us;
  const [edit, setEdit] = useState<Thing | { kind: string } | null>(null);
  const [ideas, setIdeas] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [hideDone, setHideDone] = useState(false);
  const all = thingsOf(s.things, list);
  const needle = fold(q.trim()).text;
  const doneCount = all.filter((t) => t.done_at).length;
  const tick = (t: Thing, el: Element) => {
    vibrate(t.done_at ? "off" : "done");
    if (!t.done_at) burst(el, myRole, 12);
    void putThing(t, { done: !t.done_at });
  };
  const visibleCount = KINDS[list].reduce((sum, k) => {
    const rawMine = all.filter((t) => kindOf(list, t.kind).id === k.id);
    const mine = rawMine.filter((t) => (!hideDone || !t.done_at) && (!needle || fold(t.title).text.includes(needle) || fold(t.note ?? "").text.includes(needle)));
    return sum + mine.length;
  }, 0);
  return (
    <>
      {all.length >= 4 && (
        <div className="st-filter-bar">
          <input
            className="u-field"
            type="search"
            dir="auto"
            value={q}
            placeholder={lang === "ar" ? "ابحث بالقائمة…" : "Filter items…"}
            aria-label={lang === "ar" ? "ابحث بالقائمة" : "Filter items"}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape" && q) {
                e.preventDefault();
                setQ("");
              }
            }}
          />
          {doneCount > 0 && (
            <button type="button" className="st-chip-btn" data-paper aria-pressed={hideDone} onClick={() => { vibrate("tick"); setHideDone((v) => !v); }}>
              {lang === "ar" ? "إخفاء المنجز" : "Hide done"}
            </button>
          )}
        </div>
      )}
      {(needle || hideDone) && visibleCount === 0 && (
        <div className="h-part st-paper" data-paper style={{ textAlign: "center", padding: "1.1rem" }}>
          <p className="u-quiet">{lang === "ar" ? "ماكو عناصر تطابق الفلتر" : "No items match this filter"}</p>
          <button
            type="button"
            className="st-chip-btn"
            data-paper
            style={{ marginTop: "0.6rem" }}
            onClick={() => { vibrate("tick"); setQ(""); setHideDone(false); }}
          >
            {lang === "ar" ? "عرض الكل" : "Show all"}
          </button>
        </div>
      )}
      {KINDS[list].map((k) => {
        const rawMine = all.filter((t) => kindOf(list, t.kind).id === k.id).sort((a, b) => +!!a.done_at - +!!b.done_at || (a.day ?? "9").localeCompare(b.day ?? "9"));
        const mine = rawMine.filter((t) => (!hideDone || !t.done_at) && (!needle || fold(t.title).text.includes(needle) || fold(t.note ?? "").text.includes(needle)));
        if ((needle || hideDone) && mine.length === 0) return null;
        const left = ideasLeft(k, all), open = ideas === k.id || (!rawMine.length && ideas === null && k === KINDS[list][0]);
        return (
          <section key={k.id} className="h-part st-paper" data-paper>
            <header>
              <i aria-hidden>{k.art}</i><h2 className="u-h2 u-grow">{sayIt(k.name, lang)}</h2>
              {rawMine.length > 0 && <b className="u-num" dir="ltr">{rawMine.filter((t) => t.done_at).length}/{rawMine.length}</b>}
              {left.length > 0 && <button type="button" className="u-round" aria-expanded={open} aria-label={w("thing.ideas")} onClick={() => { vibrate("tick"); setIdeas(open ? "" : k.id); }}><Icon name="spark" className="size-6" /></button>}
              <button type="button" className="u-round" aria-label={`${w("thing.add")}: ${sayIt(k.name, lang)}`} onClick={() => { vibrate("tap"); setEdit({ kind: k.id }); }}><Icon name="plus" className="size-6" /></button>
            </header>
            {mine.length > 0 && (
              <ul className="j-list">
                {mine.map((t) => (
                  <li key={t.id} className="j-row" data-done={!!t.done_at}>
                    <button type="button" className="j-tick" role="checkbox" aria-checked={!!t.done_at} aria-label={t.title} onClick={(e) => tick(t, e.currentTarget)}><span key={String(!!t.done_at)} className={t.done_at ? "u-pop" : ""} data-on={!!t.done_at} data-role={s.members.find((m) => m.seat === t.done_by)?.role ?? myRole}>{t.done_at && <Icon name="check" className="size-5" />}</span></button>
                    <button type="button" className="j-what" onClick={() => setEdit(t)}>
                      <span className="u-grow"><b dir="auto">{t.title}</b>{(t.day || t.note) && <small dir="auto">{[t.day && formatDay(t.day, { weekday: "short", day: "numeric", month: "short" }), t.note].filter(Boolean).join(" · ")}</small>}</span>
                      {whoOf(t) !== null && <Faces us={us} who={whoOf(t)!} size={38} happy={!!t.done_at} />}
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {open && !needle && left.length > 0 && <div className="h-ideas">{left.map((x) => <button key={x[0]} type="button" onClick={() => { vibrate("on"); void newThing(list, sayIt(x, lang), { kind: k.id }); }}><Icon name="plus" className="size-4" />{sayIt(x, lang)}</button>)}</div>}
          </section>
        );
      })}
      {edit && <Edit key={"id" in edit ? edit.id : edit.kind} us={us} list={list} t={"id" in edit ? edit : null} kind={"id" in edit ? kindOf(list, edit.kind).id : edit.kind} close={() => setEdit(null)} />}
    </>
  );
}

/** One line of a shared list. A step of the wedding day has a time where the others have a date. */
export function Edit({ us, list, t, kind, clock = "", close }: { us: Us; list: ThingList; t: Thing | null; kind: string; clock?: string; close: () => void }) {
  const { w, me, them, lang, dir } = us;
  const [draft, setDraft] = useDraft(`thing-${list}`);
  const [title, setTitle] = useState(t?.title ?? "");
  const [note, setNote] = useState(t?.note ?? "");
  const [part, setPart] = useState(kind);
  const [who, setWho] = useState<Who | null>(t ? whoOf(t) : null);
  const [day, setDay] = useState(t?.day ?? "");
  const [at, setAt] = useState(t?.clock ?? clock);
  const step = list === "day", hint = w(step ? "td.note" : "thing.note");
  const name = (t ? title : draft).trim();
  const save = () => {
    if (!name) return;
    const p = { title: name, note: note.trim() || null, kind: part, who: who === null ? null : (String(who) as Thing["who"]), ...(step ? { clock: at || null } : { day: day || null }) };
    if (t) void putThing(t, p);
    else { void newThing(list, name, p); setDraft(""); }
    vibrate("confirm");
    close();
  };
  return (
    <Pan title={t ? t.title : w(step ? "td.add" : "thing.add")} onClose={close}>
      <form className="u-stack" onSubmit={(e) => { e.preventDefault(); save(); }}>
        <input className="u-field" dir="auto" maxLength={80} autoFocus={!t} value={t ? title : draft} placeholder={w("jobs.what")} aria-label={w("jobs.what")} onChange={(e) => (t ? setTitle : setDraft)(e.target.value)} />
        <input className="u-field" dir="auto" maxLength={300} value={note} placeholder={hint} aria-label={hint} onChange={(e) => setNote(e.target.value)} />
        <div
          className="h-kinds"
          role="radiogroup"
          onKeyDown={(e) => {
            const next = nextTabId(KINDS[list].map((k) => k.id), part, e.key, dir === "rtl");
            if (next) {
              e.preventDefault();
              vibrate("tick");
              setPart(next);
            }
          }}
        >
          {KINDS[list].map((k) => <button key={k.id} type="button" role="radio" aria-checked={part === k.id} aria-label={sayIt(k.name, lang)} onClick={() => { vibrate("tick"); setPart(k.id); }}>{k.art}</button>)}
        </div>
        <div className="h-whos" role="radiogroup" aria-label={w("jobs.who")}>
          {([them?.seat, "both", me?.seat] as const).map((x) => x !== undefined && <button key={String(x)} type="button" role="radio" aria-checked={who === x} onClick={() => { vibrate("tick"); setWho(who === x ? null : x); }}><Faces us={us} who={x} size={44} happy={who === x} /><b dir="auto">{whoName(us, x)}</b></button>)}
        </div>
        {step && <label className="j-day"><Icon name="clock" className="size-6" /><span className="u-grow">{w("td.time")}</span><b className="u-num td-at" dir="ltr">{at}</b><input type="time" value={at} aria-label={w("td.time")} onChange={(e) => e.target.value && setAt(e.target.value)} /></label>}
        {list !== "pack" && !step && <label className="j-day"><Icon name="calendar" className="size-6" /><span className="u-grow">{day ? formatDay(day, { weekday: "long", day: "numeric", month: "long" }) : w("thing.day")}</span><input type="date" value={day} aria-label={w("thing.day")} onChange={(e) => setDay(e.target.value)} /></label>}
        <button className="u-btn" disabled={!name}>{w("save")}</button>
        {t && <button type="button" className="u-btn u-btn-soft" style={{ color: "var(--u-coral)" }} onClick={() => { vibrate("off"); void putThing(t, { gone: true }); offerUndo(t.title, () => putThing(t, { title: t.title, note: t.note, kind: t.kind, who: t.who, day: t.day, ...(step ? { clock: t.clock } : null), done: !!t.done_at, gone: false })); close(); }}>{w("delete")}</button>}
      </form>
    </Pan>
  );
}

/** What the home still needs. The house in the picture lights up as things come in. */
export function House({ us, close }: { us: Us; close: () => void }) {
  const { s, w } = us;
  const all = thingsOf(s.things, "home"), done = all.filter((t) => t.done_at).length, left = all.length - done;
  return (
    <Over title={w("house")} onClose={close}>
      <div className="h-one">
        <div className="h-top u-skybg st-paper" data-paper><HouseArt lit={all.length ? done / all.length : 0} /><p>{left ? <><Count className="u-big u-num" n={left} /> <span className="u-h2">{w("thing.left")}</span></> : <span className="u-h2">{w(all.length ? "thing.all" : "house")}</span>}</p></div>
        <ThingsList us={us} list="home" />
      </div>
    </Over>
  );
}

/** Which day of the honeymoon it is: still ahead, on it, or back home. */
export function tripState({ s, today }: Us): { to: string | null; from: string | null; till: string | null; left: number | null; on: boolean; over: boolean } {
  const c = s.couple, from = c?.trip_from ?? null, till = c?.trip_till ?? null, left = from ? daysBetween(today, from) : null;
  return { to: c?.trip_to ?? null, from, till, left, on: left !== null && left <= 0 && (!till || today <= till) && left > -60, over: !!till && today > till };
}
export const daysToTrip = (us: Us, n: number) => us.w(`trip.${us.lang === "en" ? (n === 1 ? "one" : "many") : countForm(n)}`);

export function Trip({ us, first, close }: { us: Us; first?: "pack" | "trip"; close: () => void }) {
  const { s, w, lang, wedding, today, dir } = us;
  const t = tripState(us);
  const [list, setList] = useState<"pack" | "trip">(first ?? (t.left !== null && t.left <= 10 ? "pack" : "trip"));
  const [plan, setPlan] = useState(!t.from && !t.to);
  const [to, setTo] = useState(t.to ?? "");
  const start = wedding && wedding >= today ? addDays(wedding, 2) : addDays(today, 7);
  const [from, setFrom] = useState(t.from ?? start), [till, setTill] = useState(t.till ?? addDays(start, 7));
  const span = (a: string, b: string | null) => [a, b].filter(Boolean).map((d) => formatDay(d!, { day: "numeric", month: "long" })).join(lang === "ar" ? " إلى " : " to ");
  return (
    <Over title={w("trip")} onClose={close} right={<button type="button" className="u-round u-mist" aria-label={w("trip.plan")} onClick={() => setPlan(true)}><Icon name="pen" className="size-5" /></button>}>
      <div className="h-one">
        <button type="button" className="h-trip st-paper" data-paper onClick={() => setPlan(true)}>
          <SeaArt />
          <span className="h-sail" aria-hidden><Bean role={us.theirRole} face="cool" size={78} bust /><Bean role={us.myRole} face="happy" size={78} bust /></span>
          <span className="h-say">
            {t.to && <b className="u-h" dir="auto">{t.to}</b>}
            {t.on ? <span className="u-h2">{w("trip.on")}</span> : t.over ? <span className="u-h2">{w("trip.home")}</span> : t.left !== null && t.left > 0 ? <span className="u-h2"><Count className="u-num" n={t.left} /> {daysToTrip(us, t.left)}</span> : <span className="u-h2">{w("trip.plan")}</span>}
            {t.from && <small>{span(t.from, t.till)}</small>}
          </span>
        </button>
        <div
          className="w-tabs"
          role="tablist"
          onKeyDown={(e) => {
            const next = nextTabId(["trip", "pack"] as const, list, e.key, dir === "rtl");
            if (next) {
              e.preventDefault();
              vibrate("tick");
              setList(next);
            }
          }}
        >
          {(["trip", "pack"] as const).map((k) => { const l = thingsOf(s.things, k), n = l.filter((x) => !x.done_at).length; return <button key={k} type="button" role="tab" aria-selected={list === k} onClick={() => { vibrate("tick"); setList(k); }}>{w(k === "trip" ? "trip.book" : "trip.pack")}{n > 0 && <b className="u-num">{n}</b>}</button>; })}
        </div>
        <ThingsList key={list} us={us} list={list} />
      </div>
      {plan && (
        <Pan title={w("trip.where")} onClose={() => setPlan(false)}>
          <form className="u-stack" onSubmit={(e) => {
            e.preventDefault();
            const c = peekDuo().couple;
            if (!c) return;
            const back = till >= from ? till : from;
            vibrate("done");
            void later("trip_set", { p_to: to.trim() || null, p_from: from, p_till: back }, ["couple"], { couple: { ...c, trip_to: to.trim() || null, trip_from: from, trip_till: back } });
            setPlan(false);
          }}>
            <input className="u-field" dir="auto" maxLength={60} value={to} placeholder={w("trip.where")} aria-label={w("trip.where")} onChange={(e) => setTo(e.target.value)} />
            {([["trip.from", from, setFrom, today], ["trip.till", till, setTill, from]] as const).map(([k, v, set, min]) => (
              <label key={k} className="j-day"><Icon name="calendar" className="size-6" /><span>{w(k)}</span><span className="u-grow" style={{ textAlign: "end" }}>{formatDay(v, { day: "numeric", month: "long" })}</span><input type="date" min={min} value={v} aria-label={w(k)} onChange={(e) => e.target.value && set(e.target.value)} /></label>
            ))}
            <button className="u-btn">{w("save")}</button>
          </form>
        </Pan>
      )}
    </Over>
  );
}
