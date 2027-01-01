"use client";
import { addDays, formatDay, type Day } from "@/lib/dates";
import { usePrefs } from "@/lib/hooks";
import { useI18n } from "@/lib/useI18n";
import { clock } from "@/lib/log";
import { useUs } from "../useUs";

const N = 14, TOP = 10;
/** Two weeks of nights. A full one is solid, a short one pale, against the user's sleep goal line. */
export function Nights({ today, sleep }: { today: Day; sleep: ReadonlyMap<Day, number> }) {
  const { t } = useI18n();
  const { w } = useUs();
  const prefs = usePrefs();
  const goal = Math.min(TOP, Math.max(4, prefs.goals.sleep || 7));
  const goalLabel = Number.isInteger(goal) ? String(goal) : goal.toFixed(1);
  const days = Array.from({ length: N }, (_, i) => addDays(today, i - N + 1));
  const got = days.map((d) => {
    const v = sleep.get(d);
    return v != null && Number.isFinite(v) && v > 0 ? v : 0;
  });
  const n = got.filter((h) => h > 0).length;
  if (!n) return null;
  const avg = got.reduce((a, b) => a + b, 0) / n;
  return (
    <section className="u p-card st-paper" data-paper>
      <span className="p-title"><h2 className="u-h2">{w("me.sleep")}</h2><span><b className="u-num" dir="ltr">{clock(avg)}</b> {t("wk.nights")}</span></span>
      <div className="p-nights" role="img" aria-label={t("sc.aria", { n, avg: avg.toFixed(1) })}>
        <em style={{ bottom: `${(goal / TOP) * 100}%` }}><b>{goalLabel}</b></em>
        {got.map((h, i) => <i key={days[i]} style={{ height: `${Math.max(5, (Math.min(h, TOP) / TOP) * 100)}%` }} data-full={h >= goal || undefined} data-none={!h || undefined} />)}
      </div>
      <p className="p-ends"><span>{formatDay(days[0], { day: "numeric", month: "short" })}</span><span>{w("me.today")}</span></p>
    </section>
  );
}
