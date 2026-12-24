"use client";
import type { ReactNode } from "react";
import { toggleHabit } from "@/lib/actions";
import { burst } from "@/lib/burst";
import type { Day } from "@/lib/dates";
import type { Habit } from "@/lib/db";
import { show } from "@/lib/duo/overlay";
import { askedOf, daysIn, dropTwo, joinTwo, lastDays, mineIn, otherSeat, shareHabit, tellTwos, theirsIn, twoOf, twoStats } from "@/lib/duo/twos";
import type { HabitTwo } from "@/lib/duo/types";
import { EMPTY_DAYS, useDoneDays, useHabits } from "@/lib/hooks";
import { displayName } from "@/lib/i18n";
import { formatSchedule, isDue, scheduleOf } from "@/lib/schedule";
import { Icon } from "../../Icon";
import { vibrate } from "../../ui";
import { Bean } from "../Bean";
import type { Us } from "../useUs";

export type TwoRow = { t: HabitTwo; h: Habit; title: string; mine: ReadonlySet<Day>; theirs: ReadonlySet<Day>; /** The other one keeps it as well. */ joined: boolean; run: number; best: number; days: ReadonlySet<Day> };

/** Every habit the two share, with both sides of it, and the ones that wait for my yes. */
export type Twos = { rows: TwoRow[]; asked: HabitTwo[]; /** Mine, but this phone doesn't have it (any more). */ lost: HabitTwo[] };
export function useTwos(us: Us): Twos {
  const { s, me, today, lang } = us;
  const lists = useHabits({ includeArchived: true }), done = useDoneDays();
  if (!lists || !done || me === undefined || s.phase !== "paired") return { rows: [], asked: [], lost: [] };
  const all = [...lists.habits, ...lists.supplements], rows: TwoRow[] = [], lost: HabitTwo[] = [];
  for (const t of s.twos) {
    const id = mineIn(t, me.seat), h = id && all.find((x) => x.id === id);
    if (!id) continue;
    if (!h) { lost.push(t); continue; }
    if (h.archived) continue;
    const mine = done.get(h.id) ?? EMPTY_DAYS, theirs = new Set<Day>(daysIn(t, otherSeat(me.seat))), st = twoStats(t, mine, theirs, today);
    rows.push({ t, h, title: displayName(h.name, lang), mine, theirs, joined: theirsIn(t, me.seat) !== null, run: st.current, best: st.best, days: st.days });
  }
  return { rows, asked: askedOf(s.twos, me.seat), lost };
}

/** Half a ring for each: theirs on the side where they stand, mine on the other. */
export function Halves({ us, mine, theirs, size = 64, children }: { us: Us; mine: boolean; theirs: boolean; size?: number; children?: ReactNode }) {
  const tone = (role: string, on: boolean) => (on ? (role === "bride" ? "#ffc531" : "#3f7bf6") : "var(--tw-off)");
  const [a, b] = us.dir === "rtl" ? [tone(us.myRole, mine), tone(us.theirRole, theirs)] : [tone(us.theirRole, theirs), tone(us.myRole, mine)];
  return (
    <span className="tw-ring" data-both={(mine && theirs) || undefined} style={{ width: `${size / 16}rem`, height: `${size / 16}rem` }}>
      <svg viewBox="0 0 64 64" aria-hidden fill="none" strokeWidth={7} strokeLinecap="round"><path d="M29 4.700A27.500 27.500 0 0 0 29 59.300" stroke={a} /><path d="M35 4.700A27.500 27.500 0 0 1 35 59.300" stroke={b} /></svg>
      {children}
    </span>
  );
}

/** My half of today, from anywhere. Theirs only they can fill. */
export function tickTwo(us: Us, r: TwoRow, el: Element): void {
  const on = r.mine.has(us.today), whole = !on && r.theirs.has(us.today);
  vibrate(on ? "off" : "done");
  if (!on) burst(el, us.myRole, whole ? 26 : 8, whole ? "party" : undefined);
  void toggleHabit(r.h.id, us.today).then(() => tellTwos(us.today));
}
const canTick = (r: TwoRow, today: Day) => isDue(scheduleOf(r.h), today) || r.mine.has(today);

/** Asked by the other one: say yes, or not. */
export function Asked({ us, t }: { us: Us; t: HabitTwo }) {
  const { w, wt, today, lang, theirRole, myRole } = us;
  const plan = formatSchedule({ ...t.plan, startDay: today } as Habit, lang) ?? w("hab.daily");
  return (
    <section className="tw-ask" data-role={theirRole}>
      <div><Bean role={theirRole} face="please" size={72} bust act={{ key: t.id, do: "wave" }} /><span className="u-grow"><small>{wt("two.asks")}</small><b className="u-h2" dir="auto">{t.art} {displayName(t.title, lang)}</b><small>{plan}</small></span></div>
      <div><button className="u-btn u-btn-sm" onClick={(e) => { vibrate("done"); burst(e.currentTarget, myRole, 20, "party"); void joinTwo(t, today); }}>{w("two.in")}</button><button className="u-btn u-btn-soft u-btn-sm" onClick={() => { vibrate("off"); void dropTwo(t); }}>{w("two.no")}</button></div>
    </section>
  );
}
export function AskedCall({ us }: { us: Us }) {
  const t = askedOf(us.s.twos, us.me?.seat)[0];
  return t ? <Asked key={t.id} us={us} t={t} /> : null;
}

/** On Home: a button for each, ringed by both halves. */
export function TwoStrip({ us }: { us: Us }) {
  const { w, today } = us;
  const { rows } = useTwos(us), due = rows.filter((r) => canTick(r, today) || r.theirs.has(today));
  if (!due.length) return null;
  return (
    <section className="tw-strip">
      <button className="tw-more" onClick={() => { vibrate("tap"); show({ k: "habits" }); }}><h2 className="u-h2 u-grow">{w("two.habits")}</h2><Icon name="chevronRight" className="size-6" /></button>
      <div>
        {due.slice(0, 8).map((r) => {
          const mine = r.mine.has(today), theirs = r.theirs.has(today);
          return <button key={r.t.id} role="checkbox" aria-checked={mine} disabled={!canTick(r, today)} aria-label={`${r.title}${theirs ? `. ${us.wt("two.did")}` : ""}`} onClick={(e) => tickTwo(us, r, e.currentTarget)}><Halves us={us} mine={mine} theirs={theirs}><i key={String(mine && theirs)} className={mine && theirs ? "u-pop" : ""}>{r.h.emoji}</i></Halves><b dir="auto">{r.title}</b>{r.run > 1 && <small className="u-num">🔥{r.run}</small>}</button>;
        })}
      </div>
    </section>
  );
}

/** The top of the habits screen: what waits for a yes, and what the two keep together. */
export function Together({ us, twos: { rows, asked, lost }, onOpen }: { us: Us; twos: Twos; onOpen: (habit: string) => void }) {
  const { w, wt, today, lang } = us;
  if (!rows.length && !asked.length && !lost.length) return null;
  const week = lastDays(today);
  return (
    <section className="tw-all">
      <h2 className="u-h2">{w("two")}</h2>
      {asked.map((t) => <Asked key={t.id} us={us} t={t} />)}
      {lost.map((t) => <div key={t.id} className="tw-row"><span className="tw-lost">{t.art}</span><b className="u-grow" dir="auto">{displayName(t.title, lang)}</b><button className="u-chip" onClick={() => { vibrate("done"); void joinTwo(t, today); }}>{w("two.again")}</button></div>)}
      {rows.map((r) => {
        const mine = r.mine.has(today), theirs = r.theirs.has(today);
        return (
          <div key={r.t.id} className="tw-row">
            <button className="tw-tick" role="checkbox" aria-checked={mine} disabled={!canTick(r, today)} aria-label={r.title} onClick={(e) => tickTwo(us, r, e.currentTarget)}><Halves us={us} mine={mine} theirs={theirs} size={60}><i>{r.h.emoji}</i></Halves></button>
            <button className="tw-what" onClick={() => { vibrate("tap"); onOpen(r.h.id); }}>
              <span className="u-grow"><b dir="auto">{r.title}</b><small>{!r.joined ? wt("two.wait") : mine && theirs ? w("two.done") : theirs ? wt("two.did") : (formatSchedule(r.h, lang) ?? w("hab.daily"))}</small></span>
              <span className="tw-week" aria-hidden>{week.map((d) => <i key={d}><Bit us={us} mine={r.mine.has(d)} theirs={r.theirs.has(d)} /></i>)}</span>
              {r.run > 1 && <span className="u-num tw-run">🔥{r.run}</span>}
            </button>
          </div>
        );
      })}
    </section>
  );
}

/** Two flat halves side by side, the partner's first. */
export const Bit = ({ us, mine, theirs }: { us: Us; mine: boolean; theirs: boolean }) => <><s data-role={us.theirRole} data-on={theirs || undefined} /><s data-role={us.myRole} data-on={mine || undefined} /></>;

/** On a habit's own page: how it goes for both, or the way to ask the other one in. */
export function TwoPart({ us, h, row }: { us: Us; h: Habit; row: TwoRow | undefined }) {
  const { w, wt, today, s, me, them, lang, theirRole, myRole } = us;
  if (s.phase !== "paired" || !them || !me || h.archived || h.kind !== "habit") return null;
  if (!row) return twoOf(s.twos, h.id, me.seat) ? null : <button className="u-btn u-btn-sun" onClick={(e) => { vibrate("done"); burst(e.currentTarget, myRole, 16); void shareHabit(h, displayName(h.name, them.lang ?? lang), today); }}><Icon name="heart" className="size-6" />{w("two.share")}</button>;
  return (
    <section className="tw-pair">
      <div className="tw-duo"><Bean role={theirRole} face={row.theirs.has(today) ? "laugh" : "calm"} size={76} bust /><Halves us={us} mine={row.mine.has(today)} theirs={row.theirs.has(today)} size={88}><b className="u-num">{row.run}</b></Halves><Bean role={myRole} face={row.mine.has(today) ? "laugh" : "calm"} size={76} bust /></div>
      <p><b>{w("two.run")}</b>{!row.joined ? <small>{wt("two.wait")}</small> : <small>{w("hab.best")}: <span className="u-num">{row.best}</span></small>}</p>
      <button className="u-btn u-btn-soft u-btn-sm" onClick={() => { vibrate("off"); void dropTwo(row.t); }}>{w("two.drop")}</button>
    </section>
  );
}
