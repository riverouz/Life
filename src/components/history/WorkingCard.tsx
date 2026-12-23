"use client";

import { addDays, type Day } from "@/lib/dates";
import { useWatchDays } from "@/lib/hooks";
import { countWords } from "@/lib/i18n";
import { useI18n } from "@/lib/useI18n";
import { whatsWorking, WORKING_DAYS, type Finding } from "@/lib/working";
import { Icon } from "../Icon";

/**
 * What's working: one or two plain links found in your own days, like better
 * moods after full nights. Shows only once both sides have enough days.
 */
export function WorkingCard({ today, sleep, moods }: { today: Day; sleep: ReadonlyMap<Day, number>; moods: ReadonlyMap<Day, number> }) {
  const { t, lang } = useI18n();
  const watch = useWatchDays(addDays(today, -WORKING_DAYS));
  if (!watch) return null;
  const found = whatsWorking({ sleep, moods, watch, today });
  if (!found.length) return null;

  const line = (f: Finding) => {
    if (f.id === "stepsSleep") return t("wk.stepsSleep", { d: t("wk.min", { n: Math.round((f.withAvg - f.withoutAvg) * 60) }) });
    return t(`wk.${f.id}`, { a: `${f.withAvg.toFixed(1)}/5`, b: `${f.withoutAvg.toFixed(1)}/5` });
  };

  return (
    <section className="u p-card">
      <span className="p-title"><h2 className="u-h2">{t("wk.title")}</h2></span>
      <ul className="p-found">
        {found.map((f) => (
          <li key={f.id}>
            <Icon name={f.id === "sleepMood" ? "moon" : "steps"} className="size-7" />
            <span className="u-grow"><b>{line(f)}</b><small>{countWords(t("wk.days", { a: f.nWith, b: f.nWithout }), lang)}</small></span>
          </li>
        ))}
      </ul>
    </section>
  );
}
