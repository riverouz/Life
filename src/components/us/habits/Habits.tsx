"use client";
import { useState, type CSSProperties } from "react";
import { addHabit, moveHabit, toggleHabit, updateHabit, updateSettings } from "@/lib/actions";
import { burst } from "@/lib/burst";
import { addDays, formatDay, type Day } from "@/lib/dates";
import type { Habit, HabitKind } from "@/lib/db";
import { shareHabit, tellTwos } from "@/lib/duo/twos";
import { ideasFor, IDEAS, nameOfIdea, type Idea } from "@/lib/habitIdeas";
import { byWeekday, monthCells, moveMonth, stateOf, trueStart } from "@/lib/habitMonth";
import { EMPTY_DAYS, useDoneDays, useHabits, useSettings } from "@/lib/hooks";
import { displayName } from "@/lib/i18n";
import { partTime } from "@/lib/nudges";
import { formatSchedule, isDue, scheduleOf } from "@/lib/schedule";
import { dayIsAway, habitStats } from "@/lib/streaks";
import { suppPart } from "@/lib/suppTips";
import { offerUndo } from "@/lib/undo";
import { Icon } from "../../Icon";
import { vibrate } from "../../ui";
import { Bean } from "../Bean";
import { EmojiPad } from "../chat/Emoji";
import { Count, Over, Pan } from "../parts";
import type { Us } from "../useUs";
import { Bit, Together, TwoPart, useTwos, type TwoRow } from "./Two";

/** 13 December 2026 was a Sunday. The week starts on Saturday, as it does on every calendar here. */
const WEEK = [6, 0, 1, 2, 3, 4, 5].map((n) => ({ n, day: `2026-12-${13 + n}` as Day }));
type Draft = { id?: string; /** What a ready-made one is called in the book, so it reads right in either language. */ known?: string; name: string; emoji: string; kind: HabitKind; at: string; frequency: "daily" | "interval" | "days"; everyN: number; days: string };
const blank = (kind: HabitKind): Draft => ({ name: "", emoji: kind === "supplement" ? "💊" : "⭐", kind, at: "", frequency: "daily", everyN: 2, days: "135" });
const fromIdea = (i: Idea, name: string): Draft => ({ ...blank(i.kind ?? "habit"), known: i.name[0], name, emoji: i.art, at: i.at ?? "", frequency: i.days ? "days" : i.everyN ? "interval" : "daily", everyN: i.everyN ?? 2, days: i.days ?? "135" });
const fromHabit = (h: Habit, name: string): Draft => { const s = scheduleOf(h); return { id: h.id, name, emoji: h.emoji, kind: h.kind, at: s.remindAt ?? "", frequency: s.frequency, everyN: s.frequency === "interval" ? s.everyN : 2, days: s.frequency === "days" ? s.days : "135" }; };

/** Everything about habits in one place: what is due, how it's going, and a way to add, change and sort them. */
export function Habits({ us, id, close }: { us: Us; id?: string; close: () => void }) {
  const { w, today, myRole, lang } = us;
  const settings = useSettings(), lists = useHabits({ includeArchived: true }), doneDays = useDoneDays();
  const [open, setOpen] = useState<string | null>(id === "new" ? null : (id ?? null));
  const [adding, setAdding] = useState(id === "new");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [sort, setSort] = useState(false);
  const twos = useTwos(us), shared = new Set(twos.rows.map((r) => r.h.id));
  if (!settings || !lists || !doneDays) return <Over title={w("me.habits")} onClose={close}><span /></Over>;
  const away = (d: Day) => dayIsAway(d, settings.awayFrom, settings.awayUntil);
  const all = [...lists.habits, ...lists.supplements];
  const one = open ? all.find((h) => h.id === open) : undefined;
  const days = (h: Habit) => doneDays.get(h.id) ?? EMPTY_DAYS;
  const tick = (h: Habit, day: Day, el: Element) => {
    const on = days(h).has(day);
    vibrate(on ? "off" : "done");
    if (!on) burst(el, myRole, 8);
    void toggleHabit(h.id, day).then(() => tellTwos(today));
    if (on || day >= h.startDay) return;
    const from = trueStart(scheduleOf(h), new Set([...days(h), day]), away);
    if (from < h.startDay) void updateHabit(h.id, { startDay: from });
  };
  const live = (list: Habit[]) => list.filter((h) => !h.archived);
  const habits = live(lists.habits), listed = sort ? habits : habits.filter((h) => !shared.has(h.id)), supps = settings.supplementsEnabled ? live(lists.supplements) : [];
  const shut = all.filter((h) => h.archived);
  const due = [...habits, ...supps].filter((h) => isDue(scheduleOf(h), today)), did = due.filter((h) => days(h).has(today)).length;
  const add = (d: Draft) => { setAdding(false); setDraft(d); };
  const form = draft && <Form key={`form-${draft.id ?? draft.name}`} us={us} draft={draft} onClose={() => setDraft(null)} />;

  // A habit opens on top of the list, which stays where it was underneath.
  const alone = !!id && id !== "new";
  const page = one && <One key={`one-${one.id}`} us={us} h={one} two={twos.rows.find((r) => r.h.id === one.id)} done={days(one)} away={away} onTick={tick} onEdit={() => setDraft(fromHabit(one, displayName(one.name, lang)))} close={() => (alone ? close() : setOpen(null))} />;
  if (page && alone) return <>{page}{form}</>;

  const row = (h: Habit, i: number, list: Habit[]) => {
    const s = scheduleOf(h), mine = days(h), stats = habitStats(mine, trueStart(s, mine, away), today, s, away), on = mine.has(today), now = isDue(s, today);
    return (
      <li key={h.id} className="hb-row" data-done={on || undefined}>
        <button className="hb-tick" role="checkbox" aria-checked={on} disabled={!now && !on} aria-label={displayName(h.name, lang)} onClick={(e) => tick(h, today, e.currentTarget)}><i aria-hidden>{h.emoji}</i>{on && <span className="u-pop"><Icon name="check" className="size-4" /></span>}</button>
        <button className="hb-what" onClick={() => { vibrate("tap"); setOpen(h.id); }}>
          <span className="u-grow"><b dir="auto">{displayName(h.name, lang)}</b><small>{formatSchedule(h, lang) ?? w("hab.daily")}</small></span>
          {!sort && <span className="hb-week" aria-hidden>{Array.from({ length: 7 }, (_, k) => addDays(today, k - 6)).map((d) => <i key={d} data-is={stateOf(d, s, mine, today, away)} />)}</span>}
          {!sort && <span className="hb-run u-num" data-on={stats.current > 1 || undefined}>{stats.current > 1 ? <>🔥{stats.current}</> : <Icon name="chevronRight" className="size-5" />}</span>}
        </button>
        {sort && <span className="hb-move">
          <button disabled={i === 0} aria-label={w("hab.up")} onClick={() => { vibrate("tick"); void moveHabit(h.id, -1); }}><Icon name="up" className="size-6" /></button>
          <button disabled={i === list.length - 1} aria-label={w("hab.down")} onClick={() => { vibrate("tick"); void moveHabit(h.id, 1); }}><Icon name="down" className="size-6" /></button>
        </span>}
      </li>
    );
  };
  return (
    <Over title={w("me.habits")} onClose={close} right={<button className="u-round u-go" aria-label={w("hab.add")} onClick={() => { vibrate("tap"); setAdding(true); }}><Icon name="plus" className="size-7" /></button>}>
      <div className="hb-one">
        {due.length > 0 && (
          <div className={`hb-top ${myRole === "bride" ? "u-sun" : "u-blue"}`}>
            <span className="u-grow"><span className="u-big u-num" dir="ltr"><Count n={did} />/{due.length}</span><span className="u-h2">{w(did === due.length ? "hab.alldone" : "me.today")}</span><span className="u-bar" aria-hidden><i style={{ width: `${(100 * did) / due.length}%`, background: "var(--p-mine)" }} /></span></span>
            <Bean role={myRole} face={did === due.length ? "star" : did ? "happy" : "calm"} size={104} bust touch act={{ key: did, do: did === due.length ? ["party", "dance"] : "hop" }} />
          </div>
        )}
        <Together us={us} twos={twos} onOpen={setOpen} />
        {listed.length > 0 && listed.length < habits.length && <h2 className="u-h2 hb-own">{w("two.me")}</h2>}
        {listed.length > 0 ? <ul className="hb-list">{listed.map(row)}</ul> : !habits.length && <button className="u-btn" onClick={() => setAdding(true)}><Icon name="plus" className="size-6" />{w("hab.add")}</button>}
        {supps.length > 0 && <section><h2 className="u-h2">{w("hab.supp")}</h2><ul className="hb-list">{supps.map(row)}</ul></section>}
        {habits.length + supps.length > 1 && <button className="u-btn u-btn-soft u-btn-sm hb-sort" aria-pressed={sort} onClick={() => { vibrate("tick"); setSort(!sort); }}>{w(sort ? "done" : "hab.sort")}</button>}
        {shut.length > 0 && (
          <section><h2 className="u-h2">{w("hab.away")}</h2>
            <ul className="hb-list">{shut.map((h) => <li key={h.id} className="hb-row hb-shut"><span className="hb-tick"><i aria-hidden>{h.emoji}</i></span><button className="hb-what" onClick={() => setOpen(h.id)}><b className="u-grow" dir="auto">{displayName(h.name, lang)}</b></button><button className="u-chip" onClick={() => { vibrate("on"); void updateHabit(h.id, { archived: false }); }}>{w("hab.back")}</button></li>)}</ul>
          </section>
        )}
      </div>
      {adding && <Library us={us} have={all} onPick={add} onClose={() => setAdding(false)} />}
      {page}
      {form}
    </Over>
  );
}

/** Ready-made ones by group. A tap opens it to be made one's own before it's added. */
function Library({ us, have, onPick, onClose }: { us: Us; have: Habit[]; onPick: (d: Draft) => void; onClose: () => void }) {
  const { w, lang } = us;
  const [at, setAt] = useState("body");
  const group = IDEAS.find((g) => g.id === at) ?? IDEAS[0], left = ideasFor(group, have);
  return (
    <Pan title={w("hab.add")} onClose={onClose}>
      <button className="u-btn" onClick={() => { vibrate("tap"); onPick(blank(at === "supp" ? "supplement" : "habit")); }}><Icon name="pen" className="size-6" />{w("hab.own")}</button>
      <div className="hb-groups" role="tablist">{IDEAS.map((g) => <button key={g.id} role="tab" aria-selected={g.id === at} onClick={() => { vibrate("tick"); setAt(g.id); }}><i aria-hidden>{g.art}</i>{nameOfIdea(g, lang)}</button>)}</div>
      <div className="hb-ideas" key={at}>{left.map((i) => <button key={i.name[0]} onClick={() => { vibrate("tap"); onPick(fromIdea(i, nameOfIdea(i, lang))); }}><i aria-hidden>{i.art}</i><b>{nameOfIdea(i, lang)}</b></button>)}</div>
    </Pan>
  );
}

function Form({ us, draft, onClose }: { us: Us; draft: Draft; onClose: () => void }) {
  const { w, lang, today } = us;
  const [d, setD] = useState(draft);
  const [pad, setPad] = useState(false);
  // A new supplement gets a sensible time from its name until one is picked by hand.
  const [timed, setTimed] = useState(!!draft.id || !!draft.at);
  const { them } = us, canShare = us.s.phase === "paired" && !!them && !draft.id && draft.kind === "habit";
  const [both, setBoth] = useState(false);
  const set = (p: Partial<Draft>) => setD((x) => ({ ...x, ...p }));
  const ok = !!d.name.trim() && (d.frequency !== "days" || d.days.length > 0);
  const save = async () => {
    if (!ok) return;
    const p = { name: d.name.trim(), emoji: d.emoji, remindAt: d.at || null, frequency: d.frequency, everyN: d.frequency === "interval" ? d.everyN : 1, days: d.frequency === "days" ? d.days : "0123456" };
    vibrate("done");
    if (d.id) {
      // A known name shows in the reader's language; left alone, it stays the one that is known.
      const { name, ...rest } = p;
      await updateHabit(d.id, name === draft.name.trim() ? rest : p);
    } else {
      if (d.kind === "supplement") await updateSettings({ supplementsEnabled: true });
      const h = await addHabit({ ...p, name: draft.known && p.name === draft.name ? draft.known : p.name, kind: d.kind }, today);
      if (both && canShare) await shareHabit(h, displayName(h.name, them?.lang ?? lang), today);
    }
    onClose();
  };
  if (pad) return <Pan title={w("chat.emoji")} onClose={() => setPad(false)}><EmojiPad us={us} onPick={(e) => { set({ emoji: e }); setPad(false); }} /></Pan>;
  return (
    <Pan title={w(d.id ? "hab.edit" : "hab.add")} onClose={onClose}>
      <form className="u-stack" onSubmit={(e) => { e.preventDefault(); void save(); }}>
        <div className="hb-name">
          <button type="button" className="hb-emo" aria-label={w("chat.emoji")} onClick={() => { vibrate("tap"); setPad(true); }}>{d.emoji}<span><Icon name="pen" className="size-4" /></span></button>
          <input className="u-field" dir="auto" maxLength={80} autoFocus={!d.name} value={d.name} placeholder={w("hab.name")} aria-label={w("hab.name")} onChange={(e) => set({ name: e.target.value, ...(d.kind === "supplement" && !timed ? { at: e.target.value.trim() ? partTime(suppPart(e.target.value)) : "" } : null) })} />
        </div>
        {canShare && <div className="w-tabs tw-who" role="radiogroup">{([false, true] as const).map((x) => <button key={String(x)} type="button" role="radio" aria-checked={both === x} onClick={() => { vibrate("tick"); setBoth(x); }}>{x && <Bean role={us.theirRole} face={both ? "love" : "calm"} size={34} bust />}<Bean role={us.myRole} face={both === x ? "happy" : "calm"} size={34} bust />{w(x ? "two.both" : "two.me")}</button>)}</div>}
        <div className="w-tabs" role="radiogroup">{(["daily", "days", "interval"] as const).map((k) => <button key={k} type="button" role="radio" aria-checked={d.frequency === k} onClick={() => { vibrate("tick"); set({ frequency: k }); }}>{w(`hab.${k}`)}</button>)}</div>
        {d.frequency === "days" && <div className="hb-days">{WEEK.map(({ n, day }) => <button key={n} type="button" aria-pressed={d.days.includes(String(n))} aria-label={formatDay(day, { weekday: "long" })} onClick={() => { vibrate("tick"); set({ days: (d.days.includes(String(n)) ? d.days.replace(String(n), "") : [...d.days, String(n)].sort().join("")) }); }}>{formatDay(day, { weekday: "narrow" })}</button>)}</div>}
        {d.frequency === "interval" && <div className="hb-every"><button type="button" className="u-round u-mist" aria-label="−1" disabled={d.everyN <= 2} onClick={() => { vibrate("tick"); set({ everyN: d.everyN - 1 }); }}><Icon name="minus" className="size-6" /></button><span className="u-h2 u-num">{formatSchedule({ frequency: "interval", everyN: d.everyN, startDay: today } as Habit, lang)}</span><button type="button" className="u-round u-mist" aria-label="+1" disabled={d.everyN >= 14} onClick={() => { vibrate("tick"); set({ everyN: d.everyN + 1 }); }}><Icon name="plus" className="size-6" /></button></div>}
        <div className="hb-time">
          <label className="j-day u-grow"><Icon name="bell" className="size-6" /><span className="u-grow">{d.at ? <span className="u-num" dir="ltr">{d.at}</span> : w("hab.time")}</span><input type="time" value={d.at} aria-label={w("hab.time")} onChange={(e) => { setTimed(true); set({ at: e.target.value }); }} /></label>
          {d.at && <button type="button" className="u-round u-mist" aria-label={w("delete")} onClick={() => { setTimed(true); vibrate("off"); set({ at: "" }); }}><Icon name="close" className="size-5" /></button>}
        </div>
        <button className="u-btn" disabled={!ok}>{w("save")}</button>
      </form>
    </Pan>
  );
}

/** One habit: its month, its run, and which days of the week it goes well. Any past day can be put right. */
function One({ us, h, two, done, away, onTick, onEdit, close }: { us: Us; h: Habit; two: TwoRow | undefined; done: ReadonlySet<Day>; away: (d: Day) => boolean; onTick: (h: Habit, day: Day, el: Element) => void; onEdit: () => void; close: () => void }) {
  const { w, today, myRole, lang } = us;
  const [month, setMonth] = useState(today.slice(0, 7));
  const s = scheduleOf(h), st = habitStats(done, trueStart(s, done, away), today, s, away);
  const name = displayName(h.name, lang), week = byWeekday(s, done, today, away);
  const first = [h.startDay, ...done].reduce((a, b) => (a < b ? a : b)).slice(0, 7);
  const cells = monthCells(month, 6), inMonth = cells.filter((d) => d && done.has(d)).length;
  const go = (by: number) => { vibrate("tick"); setMonth(moveMonth(month, by)); };
  return (
    <Over title={name} onClose={close} right={<button className="u-round u-mist" aria-label={w("hab.edit")} onClick={() => { vibrate("tap"); onEdit(); }}><Icon name="pen" className="size-5" /></button>}>
      <div className="hb-one">
        <div className={`hb-hero ${myRole === "bride" ? "u-sun" : "u-blue"}`}>
          <i aria-hidden>{h.emoji}</i>
          <span className="u-grow"><span className="u-big u-num"><Count n={st.current} /></span><b>{w("hab.run")}</b><small>{formatSchedule(h, lang) ?? w("hab.daily")}</small></span>
          <Bean role={myRole} face={st.status === "done-today" ? (st.current >= 7 ? "star" : "laugh") : st.missedInARow > 1 ? "sleep" : "calm"} size={96} bust touch act={{ key: done.size, do: st.status === "done-today" ? "cheer" : "nod" }} />
        </div>
        <div className="hb-nums"><span><b className="u-num">{st.best}</b><small>{w("hab.best")}</small></span><span><b className="u-num" dir="ltr">{Math.round(st.last30 * 100)}%</b><small>{w("hab.rate")}</small></span><span><b className="u-num">{done.size}</b><small>{w("hab.total")}</small></span></div>
        <TwoPart us={us} h={h} row={two} />
        <section className="hb-cal" data-two={!!two || undefined}>
          <header><button className="u-round" aria-label={w("hab.before")} disabled={month <= first} onClick={() => go(-1)}><Icon name="chevronLeft" className="size-6" /></button><h2 className="u-h2">{formatDay(`${month}-15`, { month: "long", year: "numeric" })}<small className="u-num">{inMonth}</small></h2><button className="u-round" aria-label={w("hab.after")} disabled={month >= today.slice(0, 7)} onClick={() => go(1)}><Icon name="chevronRight" className="size-6" /></button></header>
          <div className="hb-grid" key={month}>
            {WEEK.map(({ n, day }) => <b key={n} aria-hidden>{formatDay(day, { weekday: "narrow" })}</b>)}
            {cells.map((d, i) => {
              if (!d) return <span key={`x${i}`} />;
              const is = stateOf(d, s, done, today, away);
              return <button key={d} data-is={is} data-today={d === today || undefined} disabled={is === "ahead"} aria-pressed={is === "done"} aria-label={formatDay(d, { weekday: "long", day: "numeric", month: "long" })} onClick={(e) => onTick(h, d, e.currentTarget)}>{two && d <= today && <i aria-hidden><Bit us={us} mine={done.has(d)} theirs={two.theirs.has(d)} /></i>}<span>{Number(d.slice(8))}</span></button>;
            })}
          </div>
        </section>
        {week.filter((x) => x !== null).length > 1 && (
          <section className="hb-days7"><h2 className="u-h2">{w("hab.weekdays")}</h2><div>{WEEK.map(({ n, day }) => <span key={n}><span className="hb-pole"><i data-none={week[n] === null || undefined} style={{ "--v": week[n] ?? 0 } as CSSProperties} /></span><b>{formatDay(day, { weekday: "narrow" })}</b></span>)}</div></section>
        )}
        <button className="u-btn u-btn-soft" onClick={() => { vibrate(h.archived ? "on" : "off"); void updateHabit(h.id, { archived: !h.archived }); if (!h.archived) { offerUndo(name, () => updateHabit(h.id, { archived: false })); close(); } }}>{w(h.archived ? "hab.back" : "hab.rest")}</button>
      </div>
    </Over>
  );
}
