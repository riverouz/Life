"use client";
import { useState, type CSSProperties, type ReactNode } from "react";
import { daysBetween, type Day } from "@/lib/dates";
import { putEntry, removeEntry } from "@/lib/entries";
import { EXP_KIND } from "@/lib/routines";
import type { Habit } from "@/lib/db";
import { show } from "@/lib/duo/overlay";
import { vibrate } from "@/lib/haptics";
import { useDoneDays, useEntries, useHabits } from "@/lib/hooks";
import { displayName } from "@/lib/i18n";
import { keepLast } from "@/lib/keepLast";
import { findings, notYet, TO_TELL, type Finding, type StatId } from "@/lib/stats";
import { offerUndo } from "@/lib/undo";
import { Icon } from "../../Icon";
import { Bean } from "../Bean";
import { Over } from "../parts";
import type { Us } from "../useUs";
import { factorsOf, FEW_CUPS, LOOK, told, useGoals, useSeries } from "./data";
import { MOOD_FACES } from "./Tiles";

type Series = Record<StatId, Map<Day, number>>;

/** Formats a compact signed delta badge for a correlation finding header. */
export function findingDeltaLabel(f: Pick<Finding, "of" | "withAvg" | "without">): string {
  const diff = f.withAvg - f.without;
  const sign = diff > 0 ? "+" : diff < 0 ? "−" : "";
  const abs = Math.abs(diff);
  if (f.of === "habits") return `${sign}${Math.round(abs)}%`;
  if (f.of === "heart") return `${sign}${Math.round(abs)} bpm`;
  if (f.of === "sleep" || f.of === "deep") return `${sign}${abs.toFixed(1)}h`;
  return `${sign}${abs.toFixed(1)}`;
}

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
  const { w, myRole } = us, x = factorName(us, f.id, goals, habits), hi = Math.max(1e-6, f.withAvg, f.without, f.of === "mood" || f.of === "energy" ? 5 : f.of === "habits" ? 100 : 0);
  const row = (v: number, art: ReactNode, name: string, on: boolean) => {
    const ratio = Number.isFinite(v) ? Math.min(1, Math.max(0, v / hi)) : 0;
    return (
      <span className="hh-side" data-on={on || undefined}>
        <span className="hh-what"><i aria-hidden>{art}</i><b dir="auto">{name}</b></span>
        <span className="hh-bar"><s style={{ "--v": ratio } as CSSProperties} />{f.of === "mood" ? <Bean role={myRole} face={MOOD_FACES[Math.round(v) - 1] ?? "calm"} size={40} bust /> : null}<em className="u-num" dir="ltr">{told(f.of, v, true)}</em></span>
      </span>
    );
  };
  return (
    <article className="hh-went st-paper" data-paper style={{ "--hue": LOOK[f.of].hue } as CSSProperties}>
      <h3 className="u-h2" style={{ display: "flex", alignItems: "center", gap: "0.45rem" }}>
        <i><Icon name={LOOK[f.of].icon} className="size-5" /></i>
        <span>{w(`st.${f.of}`)}</span>
        <span className="st-pill u-num" dir="ltr" style={{ marginInlineStart: "auto", fontSize: "0.75rem", minHeight: "1.55rem", padding: "0.1rem 0.5rem" }}>{findingDeltaLabel(f)}</span>
      </h3>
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
      <header><h2 className="u-h">{us.w("go")}</h2>{got.list.length > 1 && <button type="button" data-paper className="u-chip" onClick={() => { vibrate("tap"); show({ k: "links" }); }}>{us.w("hd.all")}<Icon name="chevronRight" className="size-5" /></button>}</header>
      <button type="button" className="hh-top st-paper" data-paper data-card onClick={() => { vibrate("tap"); show({ k: "links" }); }}><Went us={us} f={got.list[0]} goals={got.goals} habits={got.habits} /></button>
    </section>
  );
}

/** All of them on one page, what can be told soon, and a 7-day personal experiment. */
export function Links({ us, close }: { us: Us; close: () => void }) {
  const { w, today, myRole } = us;
  const series = useSeries(today), got = useFindings(today, series), soon = series ? notYet(series, today) : [];
  return (
    <Over title={w("go")} onClose={close}>
      {got && (
        <div className="v-page hh-links">
          <ExperimentCard us={us} />
          {got.list.length ? got.list.map((f) => <Went key={f.of + f.id} us={us} f={f} goals={got.goals} habits={got.habits} />) : <div className="hh-none"><Bean role={myRole} face="look" size={132} touch /><h2 className="u-h2">{w("go.none")}</h2></div>}
          {got.list.length > 0 && <p className="hh-note"><Icon name="spark" className="size-6" />{w("go.note")}</p>}
          {soon.length > 0 && (
            <section className="v-box st-paper" data-paper><h2 className="u-h2">{w("go.soon")}</h2>
              <ul className="hh-soon">{soon.map((x) => <li key={x.id} style={{ "--hue": LOOK[x.id].hue } as CSSProperties}><i><Icon name={LOOK[x.id].icon} className="size-6" /></i><span className="u-grow"><b>{w(`st.${x.id}`)}</b><span className="hh-dots" aria-hidden>{Array.from({ length: TO_TELL }, (_, i) => <s key={i} data-on={i < TO_TELL - x.left || undefined} />)}</span></span><small>{w("go.left", { n: x.left })}</small></li>)}</ul>
            </section>
          )}
        </div>
      )}
    </Over>
  );
}

const EXP_CHOICES = [
  { id: "water10", en: "10 glasses of water / day", ar: "10 كواب ماي باليوم" },
  { id: "bed23", en: "In bed by 23:00", ar: "النوم قبل 23:00" },
  { id: "walk20", en: "20m daily walk", ar: "مشية 20 دقيقة يوميا" },
  { id: "nocaf", en: "No caffeine after 16:00", ar: "بدون كافيين بعد 16:00" },
] as const;

function ExperimentCard({ us }: { us: Us }) {
  const rows = useEntries(EXP_KIND);
  const [custom, setCustom] = useState("");
  const ar = us.lang === "ar";
  const active = rows?.find((r) => !r.deleted);
  const start = (label: string) => {
    const clean = label.trim();
    if (!clean) return;
    vibrate("done");
    void putEntry({ id: "exp-active", kind: EXP_KIND, day: us.today, data: { label: clean, start: us.today } });
    setCustom("");
  };
  if (!active) {
    return (
      <section className="v-box st-paper" data-paper>
        <h2 className="u-h2">{ar ? "تجربة 7 أيام" : "7-day experiment"}</h2>
        <div className="up-qchips" style={{ marginTop: 8 }}>
          {EXP_CHOICES.map((c) => (
            <button key={c.id} type="button" data-paper onClick={() => start(ar ? c.ar : c.en)}>
              {ar ? c.ar : c.en}
            </button>
          ))}
        </div>
        <form className="st-filter-bar" style={{ marginTop: 10 }} onSubmit={(e) => { e.preventDefault(); start(custom); }}>
          <input
            className="u-field"
            dir="auto"
            maxLength={60}
            value={custom}
            placeholder={ar ? "أو اكتب تجربتك…" : "Or write your own…"}
            aria-label={ar ? "تجربة مخصصة" : "Custom experiment"}
            onChange={(e) => setCustom(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape" && custom) {
                e.preventDefault();
                e.stopPropagation();
                setCustom("");
              }
            }}
          />
          <button type="submit" className="st-chip-btn" data-paper disabled={!custom.trim()}>
            {ar ? "ابدأ" : "Start"}
          </button>
        </form>
      </section>
    );
  }
  const startDay = String(active.data.start ?? active.day ?? us.today);
  const dayNo = Math.min(7, Math.max(1, daysBetween(startDay, us.today) + 1));
  const label = String(active.data.label ?? "");
  return (
    <section className="v-box st-paper" data-paper>
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <div className="u-grow">
          <h2 className="u-h2">{ar ? "تجربة 7 أيام" : "7-day experiment"}</h2>
          <p style={{ fontWeight: 700 }}>{label}</p>
          <small className="u-quiet u-num">{ar ? `اليوم ${dayNo} / 7` : `Day ${dayNo} / 7`}</small>
        </div>
        <button
          type="button"
          data-paper
          className="u-btn u-btn-soft u-btn-sm"
          onClick={() => {
            const saved = { id: active.id, day: active.day, data: { ...active.data } };
            vibrate("off");
            void removeEntry(active.id);
            offerUndo(label || (ar ? "التجربة" : "Experiment"), async () => {
              await putEntry({ id: saved.id, kind: EXP_KIND, day: saved.day, data: saved.data });
            });
          }}
        >
          {ar ? "إنهاء" : "End"}
        </button>
      </div>
      <progress className="st-work-prog" value={dayNo} max={7} />
    </section>
  );
}
