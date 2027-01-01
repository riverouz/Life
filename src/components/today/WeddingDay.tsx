"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { nowMinIn } from "@/lib/care";
import { usePrefs } from "@/lib/hooks";
import { planNow } from "@/lib/weddingDay";
import { useI18n } from "@/lib/useI18n";
import { Card, CardTitle } from "../ui";

const hhmm = (m: number) => {
  const safe = Number.isFinite(m) ? ((Math.floor(m) % 1440) + 1440) % 1440 : 0;
  return `${String(Math.floor(safe / 60)).padStart(2, "0")}:${String(safe % 60).padStart(2, "0")}`;
};

/** On the wedding day, Today leads with the plan you rehearsed, lit up step by step. */
export function WeddingDayCard({ tz }: { tz: string }) {
  const { t } = useI18n();
  const prefs = usePrefs();
  const [now, setNow] = useState<string | null>(null);
  useEffect(() => {
    const tick = () => setNow(hhmm(nowMinIn(tz)));
    tick();
    const id = window.setInterval(tick, 30_000);
    document.addEventListener("visibilitychange", tick);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [tz]);
  const { sorted, current, next } = planNow(prefs.timeline, now ?? "00:00");
  const reached = current < 0 ? 0 : Math.min(sorted.length, current + 1);
  return (
    <Card className="st-paper overflow-hidden" data-paper>
      <div className="mb-3 flex items-center gap-2">
        <CardTitle icon="💍" tone="gold">
          {t("wd.title")}
        </CardTitle>
        {sorted.length > 0 && (
          <span className="chip ms-auto bg-sunken text-xs font-bold text-ink-2 tabular" dir="ltr">
            {reached}/{sorted.length}
          </span>
        )}
      </div>
      {sorted.length === 0 ? (
        <p className="text-[0.9375rem] text-ink-2">{t("wd.empty")}</p>
      ) : (
        <ol className="relative ms-3 border-s-2 border-gold/40 ps-5">
          {sorted.map((it, i) => {
            const past = i < current;
            const on = i === current;
            return (
              <li key={it.id} className={`relative mb-3 last:mb-0 ${past ? "opacity-45" : ""}`}>
                <span
                  className={`absolute -start-[1.72rem] top-1.5 size-3 rounded-full ${on ? "bg-gold shadow-[0_0_14px_rgb(243_194_90)] animate-pulse" : past ? "bg-gold/60" : "border-2 border-gold/60 bg-card"}`}
                  aria-hidden
                />
                <div className="flex items-baseline gap-3">
                  <span className="figure w-12 shrink-0 text-[0.9375rem] text-gold tabular" dir="ltr">{it.time}</span>
                  <span className={`min-w-0 flex-1 text-[0.9375rem] ${on ? "font-extrabold" : "font-semibold"} ${past ? "line-through" : ""}`}>{it.label}</span>
                  {(on || i === next) && (
                    <span className={`chip shrink-0 text-[0.6875rem] ${on ? "bg-gold on-fill" : "bg-sunken text-ink-2"}`}>{on ? t("wd.now") : t("wd.next")}</span>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      )}
      <Link
        href="/plan"
        onClick={() => {
          try {
            sessionStorage.setItem("seg-plan", "wedding");
          } catch {}
        }}
        className="press mt-4 flex items-center justify-between rounded-2xl bg-rose-soft px-4 py-3 font-bold text-rose">
        <span>💌 {t("wd.letters")}</span>
        <span aria-hidden className="flip-rtl inline-block">→</span>
      </Link>
    </Card>
  );
}
