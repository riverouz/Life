"use client";

import { dayRange, formatDay, monthEnd, weekday, type Day } from "@/lib/dates";
import { useI18n } from "@/lib/useI18n";

export type HeatLevel = 0 | 1 | 2 | 3 | 4;

// Weeks start on Saturday, like calendars in Iraq.
const WEEK_START = 6;
const LABELS = ["day.sat", "day.sun", "day.mon", "day.tue", "day.wed", "day.thu", "day.fri"] as const;

export function Heatmap({
  month,
  today,
  selected,
  levelOf,
  describe,
  onSelect,
}: {
  month: Day;
  today: Day;
  selected: Day;
  levelOf: (d: Day) => HeatLevel | null;
  describe: (d: Day) => string;
  onSelect: (d: Day) => void;
}) {
  const { t } = useI18n();
  const lead = (weekday(month) - WEEK_START + 7) % 7;
  const days = dayRange(month, monthEnd(month));

  return (
    <div>
      <div className="mb-1 grid grid-cols-7 gap-1.5 text-center text-xs font-medium text-ink-3" aria-hidden>
        {LABELS.map((l) => (
          <span key={l}>{t(l)}</span>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-1.5" role="grid" aria-label={formatDay(month, { month: "long", year: "numeric" })}>
        {Array.from({ length: lead }, (_, i) => (
          <span key={`pad-${i}`} aria-hidden />
        ))}
        {days.map((d) => {
          const lvl = levelOf(d);
          const isToday = d === today;
          const isSel = d === selected;
          const future = d > today;
          return (
            <button
              key={d}
              disabled={future}
              onClick={() => onSelect(d)}
              aria-label={`${formatDay(d, { weekday: "long", day: "numeric", month: "long" })}: ${future ? t("hist.upcoming") : describe(d)}`}
              aria-pressed={isSel}
              title={future ? undefined : describe(d)}
              className={`heat-cell press tabular relative grid aspect-square place-items-center rounded-2xl text-sm font-semibold ${
                isSel ? "heat-on bg-accent text-accent-ink shadow-[0_6px_14px_rgb(243_194_90/0.4)]" : isToday ? "ring-2 ring-accent" : ""
              } ${future ? "text-ink-3/50" : ""}`}
              style={
                isSel || lvl == null
                  ? undefined
                  : { background: `var(--heat-${lvl})`, color: lvl >= 3 ? "var(--heat-ink-strong)" : "var(--ink)" }
              }
            >
              {Number(d.slice(8))}
            </button>
          );
        })}
      </div>
      <div className="mt-3 flex items-center justify-end gap-1.5 text-xs text-ink-2" aria-hidden>
        <span>{t("heat.none")}</span>
        {[0, 1, 2, 3, 4].map((l) => (
          <span key={l} className="size-4 rounded" style={{ background: `var(--heat-${l})` }} />
        ))}
        <span>{t("heat.all")}</span>
      </div>
    </div>
  );
}
