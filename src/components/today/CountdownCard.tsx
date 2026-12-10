"use client";

import type { Settings } from "@/lib/db";
import { daysBetween, formatDay, type Day } from "@/lib/dates";
import { useI18n } from "@/lib/useI18n";
import type { ReactNode } from "react";

export function CountdownCard({
  settings,
  today,
  latestKg,
  greeting,
  dateLabel,
  ring,
}: {
  settings: Settings;
  today: Day;
  latestKg?: number;
  greeting: string;
  dateLabel: string;
  ring: ReactNode;
}) {
  const { t } = useI18n();
  const left = daysBetween(today, settings.weddingDate);
  const span = Math.max(1, daysBetween(settings.journeyStart, settings.weddingDate));
  const pct = Math.min(100, Math.max(0, (daysBetween(settings.journeyStart, today) / span) * 100));
  const dayNo = daysBetween(settings.journeyStart, today) + 1;
  const lost = latestKg != null ? settings.startWeightKg - latestKg : null;

  let headline: string;
  if (left > 1) headline = t("wedding.days", { n: left });
  else if (left === 1) headline = t("wedding.tomorrow");
  else if (left === 0) headline = t("wedding.today");
  else headline = t("wedding.married");

  return (
    <section className="banner banner-bleed relative overflow-hidden">
      <div className="hero-in">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="banner-kicker">{dateLabel}</p>
          <p className="mt-1 text-[2rem] leading-none font-bold tracking-tight">{greeting}</p>
        </div>
        {ring}
      </div>
      <div className="mt-5 flex items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="banner-kicker">{t("wedding.kicker")}</p>
          <p className="figure mt-1 text-5xl font-bold tracking-tight">{headline}</p>
          {left > 1 && (
            <p className="banner-sub tabular mt-1 text-[15px]">
              {t("wedding.when", {
                weeks: Math.floor(left / 7),
                days: left % 7,
                date: formatDay(settings.weddingDate, { day: "numeric", month: "short", year: "numeric" }),
              })}
            </p>
          )}
        </div>
        <span className="pb-1 text-4xl" aria-hidden>
          💍
        </span>
      </div>

      <div className="mt-4">
        <div
          className="banner-track"
          role="progressbar"
          aria-label={t("wedding.aria")}
          aria-valuenow={Math.round(pct)}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div className="banner-fill" style={{ width: `${Math.max(pct, 2)}%` }} />
        </div>
        <div className="banner-meta tabular mt-2 flex justify-between gap-3 text-sm">
          <span>{pct < 1 ? t("wedding.dayOne", { n: dayNo }) : t("wedding.pct", { n: Math.round(pct) })}</span>
          {lost != null && Math.abs(lost) >= 0.1 && (
            <span className="font-semibold">{lost > 0 ? t("wedding.lost", { n: lost.toFixed(1) }) : t("wedding.gained", { n: (-lost).toFixed(1) })}</span>
          )}
        </div>
      </div>
      </div>
    </section>
  );
}
