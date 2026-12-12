"use client";

import { sleepMoodLink, sleepScore } from "@/lib/care";
import { addDays, formatDay, type Day } from "@/lib/dates";
import { useCheckins } from "@/lib/hooks";
import { useI18n } from "@/lib/useI18n";
import { Card, CardTitle } from "../ui";

const NIGHTS = 14;
const TOP = 10;

/** Two weeks of nights as bars, with the 7 to 9 hour band marked, and what sleep does to mood. */
export function SleepChart({ today }: { today: Day }) {
  const { t } = useI18n();
  const checkins = useCheckins();
  if (!checkins) return null;
  const days = Array.from({ length: NIGHTS }, (_, i) => addDays(today, i - NIGHTS + 1));
  const logged = days.map((d) => checkins.sleep.get(d) ?? 0);
  const count = logged.filter((h) => h > 0).length;
  const avg = count ? Math.round((logged.reduce((a, b) => a + b, 0) / count) * 10) / 10 : 0;
  const link = sleepMoodLink(checkins.sleep, checkins.moods);

  return (
    <Card>
      <CardTitle icon="📊" tone="sleep" sub={count ? t("sc.avg", { n: avg }) : t("sc.none")}>
        {t("sc.title")}
      </CardTitle>
      <div className="relative h-32" role="img" aria-label={t("sc.aria", { n: count, avg })}>
        <div className="sleep-band" style={{ bottom: `${(7 / TOP) * 100}%`, height: `${(2 / TOP) * 100}%` }} aria-hidden />
        <div className="absolute inset-0 flex items-end gap-[3px]">
          {days.map((d, i) => {
            const h = logged[i];
            const good = h > 0 && sleepScore(h) >= 80;
            return (
              <span key={d} className="flex h-full flex-1 flex-col justify-end">
                <span
                  className={`sleep-bar${h > 0 ? (good ? " sleep-good" : " sleep-short") : ""}`}
                  style={{ height: h > 0 ? `${(Math.min(h, TOP) / TOP) * 100}%` : "4%", animationDelay: `${i * 25}ms` }}
                  title={h > 0 ? `${formatDay(d, { weekday: "short", day: "numeric" })} · ${t("week.sleepVal", { n: h })}` : undefined}
                />
              </span>
            );
          })}
        </div>
      </div>
      <div className="mt-1.5 flex justify-between text-[0.6875rem] text-ink-3">
        <span>{formatDay(days[0], { day: "numeric", month: "short" })}</span>
        <span>{t("sc.band")}</span>
        <span>{formatDay(today, { day: "numeric", month: "short" })}</span>
      </div>
      {link && Math.abs(link.diff) >= 0.3 && (
        <p className="mt-3 rounded-2xl bg-sleep-soft p-3 text-[0.875rem] leading-snug">
          {link.diff > 0 ? t("sc.link", { full: link.full, short: link.short }) : t("sc.linkFlat", { full: link.full, short: link.short })}
        </p>
      )}
    </Card>
  );
}
