"use client";

import { useMemo, useState } from "react";
import { formatDay, type Day } from "@/lib/dates";
import { useEntries, useNotes, useWeights } from "@/lib/hooks";
import { lookBack } from "@/lib/onThisDay";
import { quote } from "@/lib/i18n";
import { useI18n } from "@/lib/useI18n";
import { Falcon } from "../mascot/Falcon";
import { Card } from "../ui";

/** A month ago today: how far you've come and what you wrote then. Only when there's something kind to show. */
export function MonthAgoCard({ today }: { today: Day }) {
  const { t, lang } = useI18n();
  const weights = useWeights();
  const journal = useEntries("journal");
  const notes = useNotes();
  const key = `life-monthago-${today}`;
  const [gone, setGone] = useState(false);
  const r = useMemo(() => {
    if (!weights || !journal || !notes) return null;
    const lines = [
      ...journal.map((j) => ({ day: j.day, text: String(j.data.text ?? "") })),
      ...[...notes].map(([day, text]) => ({ day, text })),
    ];
    return lookBack(weights, lines, today);
  }, [weights, journal, notes, today]);
  if (!r || gone) return null;
  if (typeof window !== "undefined" && localStorage.getItem(key) === "1") return null;
  const hide = () => {
    try {
      localStorage.setItem(key, "1");
    } catch {}
    setGone(true);
  };
  return (
    <Card className="monthago-card animate-rise">
      <div className="flex items-start gap-3">
        <Falcon mood={r.lostKg ? "proud" : "happy"} size={56} />
        <div className="min-w-0 flex-1">
          <p className="text-[0.75rem] font-bold tracking-wide text-gold uppercase">{t("ago.kicker", { date: formatDay(r.then, { day: "numeric", month: "long" }) })}</p>
          {r.lostKg != null && (
            <p className="mt-1 text-[1rem] leading-snug font-bold">
              {t("ago.weight", { then: r.thenKg!.toFixed(1), now: r.nowKg!.toFixed(1), n: r.lostKg.toFixed(1) })}
            </p>
          )}
          {r.note && (
            <blockquote className="monthago-quote mt-2 text-[0.9062rem] leading-snug text-ink-2">
              <span className="block text-[0.75rem] font-semibold text-ink-3">{t("ago.wrote")}</span>
              {quote(r.note, lang)}
            </blockquote>
          )}
        </div>
        <button type="button" onClick={hide} aria-label={t("close.aria")} className="press -me-1 -mt-1 grid size-9 shrink-0 place-items-center rounded-full text-ink-3">
          ✕
        </button>
      </div>
    </Card>
  );
}
