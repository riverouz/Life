"use client";

import type { Settings } from "@/lib/db";
import { daysBetween, formatDay, type Day } from "@/lib/dates";
import { bandClass, weddingFace } from "@/lib/i18n";
import { useI18n } from "@/lib/useI18n";
import type { ReactNode } from "react";

export function CountdownCard({
  settings,
  today,
  latestKg,
  greeting,
  dateLabel,
  hour,
  ring,
}: {
  settings: Settings;
  today: Day;
  latestKg?: number;
  greeting: string;
  dateLabel: string;
  hour: number;
  ring: ReactNode;
}) {
  const { t } = useI18n();
  const left = daysBetween(today, settings.weddingDate);
  const span = Math.max(1, daysBetween(settings.journeyStart, settings.weddingDate));
  const pct = Math.min(100, Math.max(0, (daysBetween(settings.journeyStart, today) / span) * 100));
  const dayNo = daysBetween(settings.journeyStart, today) + 1;
  const lost = latestKg != null ? settings.startWeightKg - latestKg : null;
  const face = weddingFace(left);
  const headline = face.n != null ? t(face.headline, { n: face.n }) : t(face.headline);
  const sameLine = face.kicker === face.headline;
  const weeks = Math.floor(left / 7);
  const spare = left % 7;
  const spanBits = [
    weeks === 1 ? t("wedding.weekOne") : weeks > 1 ? t("wedding.weeks", { n: weeks }) : "",
    spare === 1 ? t("wedding.one") : spare > 1 ? t("wedding.days", { n: spare }) : "",
  ].filter(Boolean);
  const spanLine = t("wedding.whenDate", {
    span: spanBits.join(t("wedding.spanJoin")),
    date: formatDay(settings.weddingDate, { day: "numeric", month: "short", year: "numeric" }),
  });

  return (
    <section className={`${bandClass(hour)} relative overflow-hidden`}>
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
          {!sameLine && <p className="banner-kicker">{t(face.kicker)}</p>}
          <p className={`figure font-bold tracking-tight ${sameLine ? "mt-1 text-4xl" : "mt-1 text-5xl"}`}>{headline}</p>
          {left > 1 && spanBits.length > 0 && (
            <p className="banner-sub tabular mt-1 text-[15px]">{spanLine}</p>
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
