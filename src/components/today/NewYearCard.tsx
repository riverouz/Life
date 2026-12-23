"use client";

import { useDraft } from "@/lib/drafts";
import { useState } from "react";
import { daysBetween, type Day } from "@/lib/dates";
import { putEntry } from "@/lib/entries";
import { vibrate } from "@/lib/haptics";
import { useEntries } from "@/lib/hooks";
import { weddingYearStarting } from "@/lib/journey";
import { quote } from "@/lib/i18n";
import { useI18n } from "@/lib/useI18n";
import { Falcon } from "../mascot/Falcon";

/** New Year's Eve into the wedding year: the year in gold, and one promise to keep in it. */
export function NewYearCard({ today, wedding }: { today: Day; wedding: Day }) {
  const { t, lang } = useI18n();
  const year = weddingYearStarting(today, wedding);
  const promises = useEntries("promise");
  const [text, setText] = useDraft("new-year");
  if (!year || !promises) return null;
  const id = `promise-${year}`;
  const saved = promises.find((e) => e.id === id)?.data.text as string | undefined;
  const save = () => {
    const v = text.trim().slice(0, 120);
    if (!v) return;
    vibrate("done");
    void putEntry({ id, kind: "promise", day: today, data: { text: v } });
  };
  return (
    <section className="newyear night rounded-[var(--radius-card)] p-5 animate-rise">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[0.8125rem] font-semibold opacity-80">{t("ny.kicker")}</p>
          <p className="newyear-year figure" aria-label={String(year)}>
            {String(year)
              .split("")
              .map((c, i) => (
                <span key={i} style={{ animationDelay: `${i * 120}ms` }}>
                  {c}
                </span>
              ))}
          </p>
          <p className="text-[0.9375rem] font-semibold">{t("ny.line", { n: daysBetween(today, wedding) })}</p>
        </div>
        <Falcon mood="cheer" size={76} />
      </div>
      {saved ? (
        <p className="newyear-promise mt-4">
          <span className="block text-[0.75rem] font-semibold opacity-75">{t("ny.yours")}</span>
          <span className="block text-[1rem] font-bold">{quote(saved, lang)}</span>
        </p>
      ) : (
        <form
          className="mt-4 flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
        >
          <input dir="auto"
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={120}
            placeholder={t("ny.placeholder")}
            aria-label={t("ny.ask")}
            className="newyear-input min-h-12 min-w-0 flex-1 rounded-2xl px-3"
          />
          <button type="submit" className="press min-h-12 shrink-0 rounded-2xl bg-[var(--gold)] px-4 font-bold text-[#1a1407]">
            {t("ny.keep")}
          </button>
        </form>
      )}
    </section>
  );
}
