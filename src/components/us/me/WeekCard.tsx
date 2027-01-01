"use client";
import { useState } from "react";
import { addDays, formatDay, type Day } from "@/lib/dates";
import { show } from "@/lib/duo/overlay";
import { vibrate } from "@/lib/haptics";
import { storyWeekDay } from "@/lib/insights";
import { weekShare } from "@/lib/weekGrid";
import { useI18n } from "@/lib/useI18n";
import { Icon } from "../../Icon";
import { useTale } from "../story/Story";
import type { Us } from "../useUs";
import { useWeek, WeekGrid } from "./WeekGrid";

/** The one place the week is shown: seven days at a time, as far back as Life goes, how it did against the seven before, and its story. */
export function WeekCard({ us, first }: { us: Us; /** The first day there is anything to look back on. */ first: Day }) {
  const { w, today, dir } = us, { t } = useI18n();
  const [back, setBack] = useState(0), [way, setWay] = useState<"on" | "back" | null>(null);
  const end = addDays(today, -7 * back), from = addDays(end, -6);
  const week = useWeek(end), before = useWeek(addDays(end, -7));
  const day = addDays(storyWeekDay(today), -7 * back), tale = useTale(us, day);
  const pct = week && weekShare(week, today), was = before && weekShare(before, today), diff = pct === null || was === null ? 0 : pct - was;
  const more = from > first;
  const go = (n: 1 | -1) => {
    if (n > 0 ? !back : !more) return vibrate("edge");
    vibrate("tick");
    setWay(n > 0 ? "on" : "back");
    setBack(back - n);
  };
  const month = { day: "numeric", month: "long" } as const;
  const range = w("ago.to", { a: formatDay(from, from.slice(5, 7) === end.slice(5, 7) ? { day: "numeric" } : month), b: formatDay(end, month) });
  return (
    <section className="u p-card wk-card st-paper" data-paper aria-label={t("histTab.week")}>
      <div
        className="mm-nav"
        onKeyDown={(e) => {
          if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
          e.preventDefault();
          const step: 1 | -1 = (e.key === "ArrowRight" ? 1 : -1) * (dir === "rtl" ? -1 : 1) as 1 | -1;
          go(step);
        }}
      >
        <button type="button" className="u-round" disabled={!more} aria-label={t("hist.prev")} onClick={() => go(-1)}><Icon name="chevronLeft" className="size-6" /></button>
        <h2 className={back ? "u-h2" : "u-h"} aria-live="polite">{back ? range : w("me.week")}</h2>
        <button type="button" className="u-round" disabled={!back} aria-label={t("hist.next")} onClick={() => go(1)}><Icon name="chevronRight" className="size-6" /></button>
      </div>
      <div className="wk-sum">
        <b className="u-big u-num" dir="ltr">{pct === null ? "–" : `${pct}%`}</b>
        {!!diff && <span data-up={diff > 0 || undefined}><Icon name={diff > 0 ? "up" : "down"} className="size-6" /><b className="u-num" dir="ltr">{Math.abs(diff)}%</b> {w("tale.was")}</span>}
      </div>
      {back > 0 && (
        <div style={{ display: "flex", justifyContent: "center", marginBottom: "0.45rem" }}>
          <button type="button" className="st-chip-btn" data-paper onClick={() => { vibrate("tick"); setWay("on"); setBack(0); }}>
            {us.lang === "ar" ? "↺ هذا الأسبوع" : "↺ This week"}
          </button>
        </div>
      )}
      <div key={end} className="wk-days" data-way={way ?? undefined} data-dir={dir}><WeekGrid week={week} today={today} /></div>
      {tale && <button type="button" className="u-btn wk-tale" onClick={() => { vibrate("tap"); show({ k: "story", ...(back ? { day } : null) }); }}><Icon name="spark" className="size-6" />{w(back ? "tale.short" : "tale")}</button>}
    </section>
  );
}
