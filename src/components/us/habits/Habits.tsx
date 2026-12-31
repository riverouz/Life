"use client";
import { useState, type CSSProperties } from "react";
import { addHabit, moveHabit, toggleHabit, updateHabit, updateSettings } from "@/lib/actions";
import { burst } from "@/lib/burst";
import { addDays, formatDay, type Day } from "@/lib/dates";
import type { Habit, HabitKind } from "@/lib/db";
import { ideasFor, IDEAS, nameOfIdea, type Idea } from "@/lib/habitIdeas";
import { byWeekday, monthCells, moveMonth, stateOf, trueStart } from "@/lib/habitMonth";
import { AUTO_KINDS, AUTO_STEP, autoFor, type Auto, type AutoKind } from "@/lib/auto";
import { settleAuto } from "@/lib/autoRun";
import { fold } from "@/lib/duo/chat";
import type { Word } from "@/lib/duo/copy";
import { show } from "@/lib/duo/overlay";
import { askHabit, endShared, sharedNow, waitingFor } from "@/lib/duo/habits";
import { updatePrefs } from "@/lib/entries";
import { EMPTY_DAYS, useDoneDays, useEveryHabit, usePrefs, useSettings } from "@/lib/hooks";
import { clock } from "@/lib/log";
import { displayName } from "@/lib/i18n";
import { partTime } from "@/lib/nudges";
import { formatSchedule, isDue, scheduleOf } from "@/lib/schedule";
import { dayIsAway, habitStats } from "@/lib/streaks";
import { suppPart } from "@/lib/suppTips";
import { offerUndo } from "@/lib/undo";
import { Icon } from "../../Icon";
import { nextTabId } from "../../Segments";
import { vibrate } from "../../ui";
import { Bean } from "../Bean";
import { EmojiPad } from "../chat/Emoji";
import { Count, Over, Pan } from "../parts";
import type { Us } from "../useUs";
import { TwoCard, TwoHabits } from "./Two";
import { TwoMonths } from "./TwoMonths";

/** 13 December 2026 was a Sunday. The week starts on Saturday, as it does on every calendar here. */
const WEEK = [6, 0, 1, 2, 3, 4, 5].map((n) => ({ n, day: `2026-12-${13 + n}` as Day }));
type Draft = { id?: string; /** What a ready-made one is called in the book, so it reads right in either language. */ known?: string; name: string; emoji: string; kind: HabitKind; at: string; frequency: "daily" | "interval" | "days"; everyN: number; days: string; auto?: Auto; /** Asked of the other one too, once it is added. */ two?: boolean };
const blank = (kind: HabitKind): Draft => ({ name: "", emoji: kind === "supplement" ? "💊" : "⭐", kind, at: "", frequency: "daily", everyN: 2, days: "135" });
const fromIdea = (i: Idea, name: string): Draft => ({ ...blank(i.kind ?? "habit"), known: i.name[0], name, emoji: i.art, at: i.at ?? "", frequency: i.days ? "days" : i.everyN ? "interval" : "daily", everyN: i.everyN ?? 2, days: i.days ?? "135", auto: autoFor(i.name[0]), two: IDEAS.find((g) => g.id === "two")?.ideas.includes(i) });
const fromHabit = (h: Habit, name: string, auto?: Auto): Draft => { const s = scheduleOf(h); return { id: h.id, name, emoji: h.emoji, kind: h.kind, at: s.remindAt ?? "", frequency: s.frequency, everyN: s.frequency === "interval" ? s.everyN : 2, days: s.frequency === "days" ? s.days : "135", auto }; };

/** Everything about habits in one place: what is due, how it's going, and a way to add, change and sort them. */
export function Habits({ us, id, close }: { us: Us; id?: string; close: () => void }) {
  const { w, today, myRole, lang } = us;
  const settings = useSettings(), prefs = usePrefs(), lists = useEveryHabit(), doneDays = useDoneDays();
  const [open, setOpen] = useState<string | null>(id === "new" ? null : (id ?? null));
  const [adding, setAdding] = useState(id === "new");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [sort, setSort] = useState(false);
  if (!settings || !lists || !doneDays) return <Over title={w("me.habits")} onClose={close}><span /></Over>;
  const away = (d: Day) => dayIsAway(d, settings.awayFrom, settings.awayUntil);
  const all = [...lists.habits, ...lists.supplements];
  const one = open ? all.find((h) => h.id === open) : undefined;
  const days = (h: Habit) => doneDays.get(h.id) ?? EMPTY_DAYS;
  const tick = (h: Habit, day: Day, el: Element) => {
    const on = days(h).has(day);
    vibrate(on ? "off" : "done");
    if (!on) burst(el, myRole, 8);
    void toggleHabit(h.id, day);
    if (day !== today) {
      offerUndo(displayName(h.name, lang), async () => {
        await toggleHabit(h.id, day);
      });
    }
    if (on || day >= h.startDay) return;
    const from = trueStart(scheduleOf(h), new Set([...days(h), day]), away);
    if (from < h.startDay) void updateHabit(h.id, { startDay: from });
  };
  const live = (list: Habit[]) => list.filter((h) => !h.archived);
  // The shared ones have a card of their own on top.
  const two = new Set(sharedNow(us.s).map((h) => h.id));
  const habits = live(lists.habits), supps = settings.supplementsEnabled ? live(lists.supplements) : [];
  const shut = all.filter((h) => h.archived);
  const due = [...habits, ...supps].filter((h) => isDue(scheduleOf(h), today)), did = due.filter((h) => days(h).has(today)).length;
  const add = (d: Draft) => { setAdding(false); setDraft(d); };
  const form = draft && <Form key={`form-${draft.id ?? draft.name}`} us={us} draft={draft} onClose={() => setDraft(null)} />;

  // A habit opens on top of the list, which stays where it was underneath.
  const alone = !!id && id !== "new";
  const page = one && <One key={`one-${one.id}`} us={us} h={one} done={days(one)} away={away} onTick={tick} onEdit={() => setDraft(fromHabit(one, displayName(one.name, lang), prefs.auto[one.id]))} close={() => (alone ? close() : setOpen(null))} />;
  if (page && alone) return <>{page}{form}</>;

  const row = (h: Habit, i: number, list: Habit[]) => {
    const s = scheduleOf(h), mine = days(h), stats = habitStats(mine, trueStart(s, mine, away), today, s, away), on = mine.has(today), now = isDue(s, today);
    return (
      <li key={h.id} className="hb-row hb-roomy st-paper" data-paper data-done={on || undefined}>
        <div className="hb-line">
          <button data-paper className="hb-tick" role="checkbox" aria-checked={on} disabled={!now && !on} aria-label={displayName(h.name, lang)} onClick={(e) => tick(h, today, e.currentTarget)}><i aria-hidden>{h.emoji}</i>{on && <span className="u-pop"><Icon name="check" className="size-4" /></span>}</button>
          <button data-paper className="hb-what" onClick={() => { vibrate("tap"); setOpen(h.id); }}>
            <span className="u-grow"><b dir="auto">{displayName(h.name, lang)}</b><small>{prefs.auto[h.id] && <Icon name="spark" className="size-4" />}{formatSchedule(h, lang) ?? w("hab.daily")}</small></span>
            {!sort && <span className="hb-run u-num" data-on={stats.current > 1 || undefined}>{stats.current > 1 ? <>🔥{stats.current}</> : <Icon name="chevronRight" className="size-5" />}</span>}
          </button>
          {sort && <span className="hb-move">
            <button data-paper disabled={i === 0} aria-label={w("hab.up")} onClick={() => { vibrate("tick"); void moveHabit(h.id, -1); }}><Icon name="up" className="size-6" /></button>
            <button data-paper disabled={i === list.length - 1} aria-label={w("hab.down")} onClick={() => { vibrate("tick"); void moveHabit(h.id, 1); }}><Icon name="down" className="size-6" /></button>
          </span>}
        </div>
        {!sort && <div className="hb-seven">{Array.from({ length: 7 }, (_, k) => addDays(today, k - 6)).map((d) => {
          const is = stateOf(d, s, mine, today, away);
          return <button key={d} data-paper data-is={is} data-spare={stats.spares.has(d) || undefined} data-today={d === today || undefined} aria-pressed={is === "done"} aria-label={`${displayName(h.name, lang)}, ${formatDay(d, { weekday: "long", day: "numeric", month: "long" })}`} onClick={(e) => tick(h, d, e.currentTarget)}><span>{formatDay(d, { weekday: "narrow" })}</span><i>{is === "done" && <Icon name="check" className="size-5" />}</i></button>;
        })}</div>}
      </li>
    );
  };
  return (
    <Over title={w("me.habits")} onClose={close} right={<button data-paper className="u-round u-go" aria-label={w("hab.add")} onClick={() => { vibrate("tap"); setAdding(true); }}><Icon name="plus" className="size-7" /></button>}>
      <div className="hb-one">
        {due.length > 0 && (
          <div className={`hb-top st-paper ${myRole === "bride" ? "u-sun" : "u-blue"}`} data-paper>
            <span className="u-grow"><span className="u-big u-num" dir="ltr"><Count n={did} />/{due.length}</span><span className="u-h2">{w(did === due.length ? "hab.alldone" : "me.today")}</span><span className="u-bar" aria-hidden><i style={{ width: `${(100 * did) / due.length}%`, background: "var(--p-mine)" }} /></span></span>
            <Bean role={myRole} face={did === due.length ? "star" : did ? "happy" : "calm"} size={104} bust touch act={{ key: did, do: did === due.length ? ["party", "dance"] : "hop" }} />
          </div>
        )}
        <TwoHabits us={us} />
        {habits.some((h) => !two.has(h.id)) ? <ul className="hb-list">{habits.filter((h) => !two.has(h.id)).map(row)}</ul> : habits.length === 0 && <button data-paper className="u-btn" onClick={() => setAdding(true)}><Icon name="plus" className="size-6" />{w("hab.add")}</button>}
        {supps.length > 0 && <section><button data-paper className="dd-link" onClick={() => { vibrate("tap"); show({ k: "shelf" }); }}><h2 className="u-h2">{w("hab.supp")}</h2><Icon name="box" className="size-5" /></button><ul className="hb-list">{supps.map(row)}</ul></section>}
        {habits.length + supps.length > 1 && <button data-paper className="u-btn u-btn-soft u-btn-sm hb-sort" aria-pressed={sort} onClick={() => { vibrate("tick"); setSort(!sort); }}>{w(sort ? "done" : "hab.sort")}</button>}
        {shut.length > 0 && (
          <section><h2 className="u-h2">{w("hab.away")}</h2>
            <ul className="hb-list">{shut.map((h) => <li key={h.id} className="hb-row hb-shut st-paper" data-paper><span className="hb-tick"><i aria-hidden>{h.emoji}</i></span><button data-paper className="hb-what" onClick={() => setOpen(h.id)}><b className="u-grow" dir="auto">{displayName(h.name, lang)}</b></button><button data-paper className="u-chip" onClick={() => { vibrate("on"); void updateHabit(h.id, { archived: false }); }}>{w("hab.back")}</button></li>)}</ul>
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
  const [q, setQ] = useState("");
  const needle = fold(q.trim()).text;
  const group = IDEAS.find((g) => g.id === at) ?? IDEAS[0];
  const left = needle
    ? Array.from(new Map(IDEAS.flatMap((g) => ideasFor(g, have)).map((i) => [i.name[0], i])).values()).filter(
        (i) => fold(nameOfIdea(i, lang)).text.includes(needle) || fold(i.name[0]).text.includes(needle),
      )
    : ideasFor(group, have);
  return (
    <Pan title={w("hab.add")} onClose={onClose}>
      <button data-paper className="u-btn" onClick={() => { vibrate("tap"); onPick(blank(at === "supp" ? "supplement" : "habit")); }}><Icon name="pen" className="size-6" />{w("hab.own")}</button>
      <input
        className="u-field"
        type="search"
        dir="auto"
        value={q}
        placeholder={lang === "ar" ? "ابحث بالمكتبة…" : "Search habit library…"}
        aria-label={lang === "ar" ? "ابحث بالمكتبة" : "Search habit library"}
        onChange={(e) => setQ(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Escape" && q.length > 0) {
            e.preventDefault();
            e.stopPropagation();
            setQ("");
          }
        }}
      />
      {!needle && (
        <div
          className="hb-groups"
          role="tablist"
          onKeyDown={(e) => {
            const next = nextTabId(IDEAS.map((g) => g.id), at, e.key, us.dir === "rtl");
            if (!next) return;
            e.preventDefault();
            vibrate("tick");
            setAt(next);
            e.currentTarget.querySelector<HTMLButtonElement>(`[data-tab="${next}"]`)?.focus();
          }}
        >
          {IDEAS.map((g) => <button key={g.id} data-tab={g.id} data-paper role="tab" aria-selected={g.id === at} onClick={() => { vibrate("tick"); setAt(g.id); }}><i aria-hidden>{g.art}</i>{nameOfIdea(g, lang)}</button>)}
        </div>
      )}
      {needle && left.length === 0 ? (
        <p className="u-quiet" style={{ textAlign: "center", paddingBlock: 12 }}>
          {lang === "ar" ? "ماكو عادة مطابقة بالمكتبة" : "No matching habits in library"}
        </p>
      ) : (
        <div className="hb-ideas" key={needle ? "search" : at}>{left.map((i) => <button key={i.name[0]} data-paper onClick={() => { vibrate("tap"); onPick(fromIdea(i, nameOfIdea(i, lang))); }}><i aria-hidden>{i.art}</i><b>{nameOfIdea(i, lang)}</b></button>)}</div>
      )}
    </Pan>
  );
}

function Form({ us, draft, onClose }: { us: Us; draft: Draft; onClose: () => void }) {
  const { w, lang, today } = us;
  const [d, setD] = useState(draft);
  const [pad, setPad] = useState(false);
  // A new supplement gets a sensible time from its name until one is picked by hand.
  const [timed, setTimed] = useState(!!draft.id || !!draft.at);
  const canTwo = us.s.phase === "paired" && !d.id && d.kind === "habit", isTwo = !!d.id && sharedNow(us.s).some((x) => x.id === d.id);
  const set = (p: Partial<Draft>) => setD((x) => ({ ...x, ...p }));
  const ok = !!d.name.trim() && (d.frequency !== "days" || d.days.length > 0);
  const save = async () => {
    if (!ok) return;
    const p = { name: d.name.trim(), emoji: d.emoji, remindAt: d.at || null, frequency: d.frequency, everyN: d.frequency === "interval" ? d.everyN : 1, days: d.frequency === "days" ? d.days : "0123456" };
    vibrate("done");
    let id = d.id;
    if (d.id) {
      // A known name shows in the reader's language; left alone, it stays the one that is known.
      const { name, ...rest } = p;
      await updateHabit(d.id, name === draft.name.trim() ? rest : p);
    } else {
      if (d.kind === "supplement") await updateSettings({ supplementsEnabled: true });
      const made = await addHabit({ ...p, name: draft.known && p.name === draft.name ? draft.known : p.name, kind: d.kind }, today);
      id = made.id;
      if (canTwo && d.two) await askHabit(made, today);
    }
    if (id && JSON.stringify(d.auto) !== JSON.stringify(d.id ? draft.auto : undefined)) {
      const key = id, auto = d.auto;
      await updatePrefs((p) => { const all = { ...p.auto }; if (auto) all[key] = auto; else delete all[key]; return { auto: all }; });
      if (auto) await settleAuto(today);
    }
    onClose();
  };
  const lim = d.auto && AUTO_STEP[d.auto.by], autoName = (k: AutoKind): Word => (k === "water" || k === "workout" || k === "meal" ? `auto.${k}` : `st.${k}`);
  const more = (by: 1 | -1) => { if (!d.auto || !lim) return; vibrate("tick"); set({ auto: { ...d.auto, n: Math.min(lim.max, Math.max(lim.min, (d.auto.n ?? lim.from) + by * lim.by)) } }); };
  if (pad) return <Pan title={w("chat.emoji")} onClose={() => setPad(false)}><EmojiPad us={us} onPick={(e) => { set({ emoji: e }); setPad(false); }} /></Pan>;
  return (
    <Pan title={w(d.id ? "hab.edit" : "hab.add")} onClose={onClose}>
      <form className="u-stack" onSubmit={(e) => { e.preventDefault(); void save(); }}>
        <div className="hb-name">
          <button type="button" data-paper className="hb-emo" aria-label={w("chat.emoji")} onClick={() => { vibrate("tap"); setPad(true); }}>{d.emoji}<span><Icon name="pen" className="size-4" /></span></button>
          <input className="u-field" dir="auto" maxLength={80} autoFocus={!d.name} value={d.name} placeholder={w("hab.name")} aria-label={w("hab.name")} onChange={(e) => set({ name: e.target.value, ...(d.kind === "supplement" && !timed ? { at: e.target.value.trim() ? partTime(suppPart(e.target.value)) : "" } : null) })} />
        </div>
        {!isTwo && <div className="w-tabs" role="radiogroup">{(["daily", "days", "interval"] as const).map((k) => <button key={k} data-paper type="button" role="radio" aria-checked={d.frequency === k} aria-selected={d.frequency === k} onClick={() => { vibrate("tick"); set({ frequency: k }); }}>{w(`hab.${k}`)}</button>)}</div>}
        {!isTwo && d.frequency === "days" && <div className="hb-days">{WEEK.map(({ n, day }) => <button key={n} data-paper type="button" aria-pressed={d.days.includes(String(n))} aria-label={formatDay(day, { weekday: "long" })} onClick={() => { vibrate("tick"); set({ days: (d.days.includes(String(n)) ? d.days.replace(String(n), "") : [...d.days, String(n)].sort().join("")) }); }}>{formatDay(day, { weekday: "narrow" })}</button>)}</div>}
        {!isTwo && d.frequency === "interval" && <div className="hb-every"><button type="button" data-paper className="u-round u-mist" aria-label="−1" disabled={d.everyN <= 2} onClick={() => { vibrate("tick"); set({ everyN: d.everyN - 1 }); }}><Icon name="minus" className="size-6" /></button><span className="u-h2 u-num">{formatSchedule({ frequency: "interval", everyN: d.everyN, startDay: today } as Habit, lang)}</span><button type="button" data-paper className="u-round u-mist" aria-label="+1" disabled={d.everyN >= 14} onClick={() => { vibrate("tick"); set({ everyN: d.everyN + 1 }); }}><Icon name="plus" className="size-6" /></button></div>}
        <div className="hb-time">
          <label className="j-day u-grow"><Icon name="bell" className="size-6" /><span className="u-grow">{d.at ? <span className="u-num" dir="ltr">{d.at}</span> : w("hab.time")}</span><input type="time" value={d.at} aria-label={w("hab.time")} onChange={(e) => { setTimed(true); set({ at: e.target.value }); }} /></label>
          {d.at && <button type="button" data-paper className="u-round u-mist" aria-label={w("delete")} onClick={() => { setTimed(true); vibrate("off"); set({ at: "" }); }}><Icon name="close" className="size-5" /></button>}
        </div>
        {canTwo && <button type="button" data-paper className="q-share" role="switch" aria-checked={!!d.two} onClick={() => { vibrate(d.two ? "off" : "on"); set({ two: !d.two }); }}><Bean role={us.theirRole} face={d.two ? "laugh" : "calm"} size={52} bust /><span className="u-grow"><b>{us.wt("two.ask")}</b><small>{us.wt("two.sees")}</small></span><i className="q-switch" data-on={d.two || undefined} aria-hidden /></button>}
        {d.kind === "habit" && <div className="hb-auto">
          <b className="u-label">{w("auto")}</b>
          <div className="no-scrollbar" role="radiogroup" aria-label={w("auto")}>
            <button type="button" data-paper className="u-chip" role="radio" aria-checked={!d.auto} aria-pressed={!d.auto} onClick={() => { vibrate("tick"); set({ auto: undefined }); }}>{w("auto.none")}</button>
            {AUTO_KINDS.map((k) => <button key={k} data-paper type="button" className="u-chip" role="radio" aria-checked={d.auto?.by === k} aria-pressed={d.auto?.by === k} onClick={() => { vibrate("tick"); set({ auto: { by: k, ...(AUTO_STEP[k] ? { n: AUTO_STEP[k].from } : {}) } }); }}>{w(autoName(k))}</button>)}
          </div>
          {d.auto && lim && <div className="hb-every"><button type="button" data-paper className="u-round u-mist" aria-label={w("log.less")} disabled={(d.auto.n ?? lim.from) <= lim.min} onClick={() => more(-1)}><Icon name="minus" className="size-6" /></button><span className="u-h2 u-num" dir="ltr">{d.auto.by === "sleep" ? clock(d.auto.n ?? lim.from) : (d.auto.n ?? lim.from).toLocaleString("en-US")}+</span><button type="button" data-paper className="u-round u-mist" aria-label={w("log.plus")} disabled={(d.auto.n ?? lim.from) >= lim.max} onClick={() => more(1)}><Icon name="plus" className="size-6" /></button></div>}
        </div>}
        <button data-paper className="u-btn" disabled={!ok}>{w("save")}</button>
      </form>
    </Pan>
  );
}

/** One habit: its month, its run, and which days of the week it goes well. Any past day can be put right. */
function One({ us, h, done, away, onTick, onEdit, close }: { us: Us; h: Habit; done: ReadonlySet<Day>; away: (d: Day) => boolean; onTick: (h: Habit, day: Day, el: Element) => void; onEdit: () => void; close: () => void }) {
  const { w, today, myRole, lang } = us;
  const [month, setMonth] = useState(today.slice(0, 7)), [cal, setCal] = useState(false);
  const s = scheduleOf(h), st = habitStats(done, trueStart(s, done, away), today, s, away);
  const name = displayName(h.name, lang), week = byWeekday(s, done, today, away);
  const first = [h.startDay, ...done].reduce((a, b) => (a < b ? a : b)).slice(0, 7);
  const cells = monthCells(month, 6), inMonth = cells.filter((d) => d && done.has(d)).length;
  const go = (by: number) => { vibrate("tick"); setMonth(moveMonth(month, by)); };
  const two = sharedNow(us.s).find((x) => x.id === h.id), waits = waitingFor(us.s, h.id), canAsk = us.s.phase === "paired" && h.kind === "habit" && !h.archived && !two && !waits;
  return (
    <Over title={name} onClose={close} right={<button data-paper className="u-round u-mist" aria-label={w("hab.edit")} onClick={() => { vibrate("tap"); onEdit(); }}><Icon name="pen" className="size-5" /></button>}>
      <div className="hb-one">
        <div className={`hb-hero ${myRole === "bride" ? "u-sun" : "u-blue"}`}>
          <i aria-hidden>{h.emoji}</i>
          <span className="u-grow"><span className="u-big u-num"><Count n={st.current} /></span><b>{w("hab.run")}</b><small>{formatSchedule(h, lang) ?? w("hab.daily")}</small></span>
          <Bean role={myRole} face={st.status === "done-today" ? (st.current >= 7 ? "star" : "laugh") : st.missedInARow > 1 ? "sleep" : "calm"} size={96} bust touch act={{ key: done.size, do: st.status === "done-today" ? "cheer" : "nod" }} />
        </div>
        {two && <TwoCard us={us} h={two} bare />}
        {two && <TwoMonths us={us} h={two} editing={cal} onEdit={() => { vibrate("tap"); setCal(!cal); }} />}
        {canAsk && <button data-paper className="q-share" onClick={() => { vibrate("done"); void askHabit(h, today); }}><Bean role={us.theirRole} face="look" size={52} bust /><span className="u-grow"><b>{us.wt("two.ask")}</b><small>{us.wt("two.sees")}</small></span><Icon name="plus" className="size-6" /></button>}
        {waits && <div className="q-share"><Bean role={us.theirRole} face="look" size={52} bust /><b className="u-grow">{us.wt("two.wait")}</b><button data-paper className="u-chip" onClick={() => { vibrate("off"); void endShared(h.id); }}>{w("cancel")}</button></div>}
        <div className="hb-nums"><span><b className="u-num">{st.best}</b><small>{w("hab.best")}</small></span><span><b className="u-num" dir="ltr">{Math.round(st.last30 * 100)}%</b><small>{w("hab.rate")}</small></span><span><b className="u-num">{done.size}</b><small>{w("hab.total")}</small></span></div>
        {(!two || cal) && <section className="hb-cal">
          <header><button data-paper className="u-round" aria-label={w("hab.before")} disabled={month <= first} onClick={() => go(-1)}><Icon name="chevronLeft" className="size-6" /></button><h2 className="u-h2">{formatDay(`${month}-15`, { month: "long", year: "numeric" })}<small className="u-num">{inMonth}</small></h2><button data-paper className="u-round" aria-label={w("hab.after")} disabled={month >= today.slice(0, 7)} onClick={() => go(1)}><Icon name="chevronRight" className="size-6" /></button></header>
          {month !== today.slice(0, 7) && (
            <div style={{ display: "flex", justifyContent: "center", marginBottom: 8 }}>
              <button type="button" data-paper className="st-chip-btn" onClick={() => { vibrate("tick"); setMonth(today.slice(0, 7)); }}>
                {lang === "ar" ? "هذا الشهر" : "This month"}
              </button>
            </div>
          )}
          <div className="hb-grid" key={month}>
            {WEEK.map(({ n, day }) => <b key={n} aria-hidden>{formatDay(day, { weekday: "narrow" })}</b>)}
            {cells.map((d, i) => {
              if (!d) return <span key={`x${i}`} />;
              const is = stateOf(d, s, done, today, away);
              return <button key={d} data-paper data-is={is} data-spare={st.spares.has(d) || undefined} data-today={d === today || undefined} disabled={is === "ahead"} aria-pressed={is === "done"} aria-label={formatDay(d, { weekday: "long", day: "numeric", month: "long" })} onClick={(e) => onTick(h, d, e.currentTarget)}>{Number(d.slice(8))}</button>;
            })}
          </div>
        </section>}
        {cells.some((d) => d && st.spares.has(d)) && <p className="hh-spare"><i aria-hidden />{w("spare")}</p>}
        {week.filter((x) => x !== null).length > 1 && (
          <section className="hb-days7"><h2 className="u-h2">{w("hab.weekdays")}</h2><div>{WEEK.map(({ n, day }) => <span key={n}><span className="hb-pole"><i data-none={week[n] === null || undefined} style={{ "--v": week[n] ?? 0 } as CSSProperties} /></span><b>{formatDay(day, { weekday: "narrow" })}</b></span>)}</div></section>
        )}
        {two && <button data-paper className="u-btn u-btn-soft" onClick={() => { vibrate("off"); void endShared(h.id); }}>{w("two.end")}</button>}
        <button data-paper className="u-btn u-btn-soft" onClick={() => { vibrate(h.archived ? "on" : "off"); void updateHabit(h.id, { archived: !h.archived }); if (!h.archived) { offerUndo(name, () => updateHabit(h.id, { archived: false })); close(); } }}>{w(h.archived ? "hab.back" : "hab.rest")}</button>
      </div>
    </Over>
  );
}
