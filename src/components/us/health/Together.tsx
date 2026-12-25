"use client";
import { type CSSProperties, type ReactNode } from "react";
import type { Day } from "@/lib/dates";
import type { Habit } from "@/lib/db";
import { show } from "@/lib/duo/overlay";
import { vibrate } from "@/lib/haptics";
import { useDoneDays, useHabits } from "@/lib/hooks";
import { displayName } from "@/lib/i18n";
import { keepLast } from "@/lib/keepLast";
import { findings, notYet, TO_TELL, type Finding, type StatId } from "@/lib/stats";
import { Icon } from "../../Icon";
import { Bean } from "../Bean";
import { Over } from "../parts";
import type { Us } from "../useUs";
import { factorsOf, FEW_CUPS, LOOK, told, useGoals, useSeries } from "./data";
import { MOOD_FACES } from "./Tiles";

type Series = Record<StatId, Map<Day, number>>;
/** What a day had, in a picture and a word: a habit by its name, a number by what it reached. */
export function factorName(us: Us, id: string, goals: Partial<Record<StatId, number>>, habits: readonly Habit[]): { art: ReactNode; name: string } {
  const h = habits.find((x) => x.id === id);
  if (h) return { art: h.emoji, name: displayName(h.name, us.lang) };
  const k = id as StatId;
  return { art: <Icon name={LOOK[k].icon} className="size-6" />, name: k === "drinks" ? us.w("go.few", { n: FEW_CUPS }) : k === "calm" ? us.w("calm.did") : `${us.w(`st.${k}`)} ${told(k, goals[k] ?? 0)}+` };
}

/** Everything that went together lately, strongest first. */
const find = keepLast((series: Series, habits: readonly Habit[], done: NonNullable<ReturnType<typeof useDoneDays>>, today: Day, goalsText: string) => {
  const goals = JSON.parse(goalsText) as Partial<Record<StatId, number>>;
  return { list: findings(series, factorsOf(series, goals, habits, done), today), goals, habits };
});
export function useFindings(today: Day, series: Series | null) {
  // The goals are a new object each time; their text isn't.
  const goals = JSON.stringify(useGoals()), lists = useHabits(), done = useDoneDays();
  return series && lists && done ? find(series, lists.habits, done, today, goals) : null;
}

/** Days that had it above the days that didn't: two bars, two numbers, no verdict. */
export function Went({ us, f, goals, habits }: { us: Us; f: Finding; goals: Partial<Record<StatId, number>>; habits: readonly Habit[] }) {
  const { w, myRole } = us, x = factorName(us, f.id, goals, habits), hi = Math.max(f.withAvg, f.without, f.of === "mood" || f.of === "energy" ? 5 : f.of === "habits" ? 100 : 0);
  const row = (v: number, art: ReactNode, name: string, on: boolean) => (
    <span className="hh-side" data-on={on || undefined}>
      <span className="hh-what"><i aria-hidden>{art}</i><b dir="auto">{name}</b></span>
      <span className="hh-bar"><s style={{ "--v": v / hi } as CSSProperties} />{f.of === "mood" ? <Bean role={myRole} face={MOOD_FACES[Math.round(v) - 1] ?? "calm"} size={40} bust /> : null}<em className="u-num" dir="ltr">{told(f.of, v, true)}</em></span>
    </span>
  );
  return (
    <article className="hh-went" style={{ "--hue": LOOK[f.of].hue } as CSSProperties}>
      <h3 className="u-h2"><i><Icon name={LOOK[f.of].icon} className="size-5" /></i>{w(`st.${f.of}`)}</h3>
      {row(f.withAvg, x.art, x.name, true)}
      {row(f.without, null, w("go.rest"), false)}
    </article>
  );
}

/** The strongest one, on the health page. Nothing at all while there is nothing to say. */
export function TogetherCard({ us, series }: { us: Us; series: Series }) {
  const got = useFindings(us.today, series);
  if (!got?.list.length) return null;
  return (
    <section className="v-sec">
      <header><h2 className="u-h">{us.w("go")}</h2>{got.list.length > 1 && <button className="u-chip" onClick={() => { vibrate("tap"); show({ k: "links" }); }}>{us.w("hd.all")}<Icon name="chevronRight" className="size-5" /></button>}</header>
      <button className="hh-top" data-card onClick={() => { vibrate("tap"); show({ k: "links" }); }}><Went us={us} f={got.list[0]} goals={got.goals} habits={got.habits} /></button>
    </section>
  );
}

/** All of them on one page, and what can be told soon. */
export function Links({ us, close }: { us: Us; close: () => void }) {
  const { w, today, myRole } = us;
  const series = useSeries(today), got = useFindings(today, series), soon = series ? notYet(series, today) : [];
  return (
    <Over title={w("go")} onClose={close}>
      {got && (
        <div className="v-page hh-links">
          {got.list.length ? got.list.map((f) => <Went key={f.of + f.id} us={us} f={f} goals={got.goals} habits={got.habits} />) : <div className="hh-none"><Bean role={myRole} face="look" size={132} touch /><h2 className="u-h2">{w("go.none")}</h2></div>}
          {got.list.length > 0 && <p className="hh-note"><Icon name="spark" className="size-6" />{w("go.note")}</p>}
          {soon.length > 0 && (
            <section className="v-box"><h2 className="u-h2">{w("go.soon")}</h2>
              <ul className="hh-soon">{soon.map((x) => <li key={x.id} style={{ "--hue": LOOK[x.id].hue } as CSSProperties}><i><Icon name={LOOK[x.id].icon} className="size-6" /></i><span className="u-grow"><b>{w(`st.${x.id}`)}</b><span className="hh-dots" aria-hidden>{Array.from({ length: TO_TELL }, (_, i) => <s key={i} data-on={i < TO_TELL - x.left || undefined} />)}</span></span><small>{w("go.left", { n: x.left })}</small></li>)}</ul>
            </section>
          )}
        </div>
      )}
    </Over>
  );
}
