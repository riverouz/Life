"use client";

import { useDeferredValue, useMemo, useState } from "react";
import { formatDay, type Day } from "@/lib/dates";
import { useEntries, useNotes } from "@/lib/hooks";
import { countWords, MOOD_KEYS } from "@/lib/i18n";
import { MOODS } from "@/lib/insights";
import { JOURNAL_KIND, journalLines, searchJournal } from "@/lib/journal";
import { useI18n } from "@/lib/useI18n";
import { Card, Skeleton } from "../ui";

/** Every journal page, newest first, with a search box. Writing happens on Today. */
export function JournalPanel({ today, onWrite }: { today: Day; onWrite: () => void }) {
  const { t, lang } = useI18n();
  const entries = useEntries(JOURNAL_KIND);
  const notes = useNotes();
  const [query, setQuery] = useState("");
  const q = useDeferredValue(query);
  const [open, setOpen] = useState<string | null>(null);
  const lines = useMemo(() => (entries && notes ? journalLines(entries, notes) : null), [entries, notes]);
  const shown = useMemo(() => (lines ? searchJournal(lines, q) : []), [lines, q]);
  if (!lines) return <Skeleton className="h-40" />;

  if (!lines.length) {
    return (
      <Card className="text-center">
        <p className="text-3xl" aria-hidden>
          📓
        </p>
        <p className="mt-2 font-bold">{t("jr.empty")}</p>
        <p className="mt-1 text-[0.875rem] text-ink-3">{t("jr.emptySub")}</p>
        <button type="button" onClick={onWrite} className="press mt-4 min-h-12 rounded-2xl bg-mind-soft px-5 font-bold text-mind">
          {t("jr.write")}
        </button>
      </Card>
    );
  }

  const words = lines.reduce((n, l) => n + l.text.split(/\s+/).filter(Boolean).length, 0);
  return (
    <>
      <Card>
        <div className="flex items-baseline justify-between gap-2">
          <p className="font-bold">{countWords(t("jr.count", { n: lines.length }), lang)}</p>
          <p className="text-[0.8125rem] text-ink-3 tabular-nums">{countWords(t("jr.words", { n: words }), lang)}</p>
        </div>
        <label className="mt-3 flex min-h-12 items-center gap-2 rounded-2xl border border-line bg-sunken px-3 focus-within:border-mind">
          <span aria-hidden className="text-ink-3">
            🔍
          </span>
          <input
            type="search"
            dir="auto"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("jr.search")}
            aria-label={t("jr.search")}
            className="min-w-0 flex-1 bg-transparent text-base outline-none"
          />
        </label>
      </Card>
      {shown.length === 0 ? (
        <p className="px-2 text-center text-ink-3">{t("jr.none")}</p>
      ) : (
        <ul className="space-y-3">
          {shown.slice(0, 200).map((l) => {
            const m = l.mood ? MOODS[l.mood - 1] : null;
            const long = l.text.length > 180 || l.text.split("\n").length > 3;
            const expanded = open === l.id || (q.trim() !== "" && shown.length <= 3);
            return (
              <li key={l.id}>
                <Card className="journal-page">
                  <button
                    type="button"
                    disabled={!long}
                    aria-expanded={long ? expanded : undefined}
                    onClick={() => setOpen(expanded ? null : l.id)}
                    className="block w-full text-start"
                  >
                    <span className="flex items-center justify-between gap-2 text-[0.8125rem] font-semibold text-ink-3">
                      <span>{l.day === today ? t("hist.today") : formatDay(l.day, { weekday: "short", day: "numeric", month: "short" })}</span>
                      {m && (
                        <span title={t(MOOD_KEYS[m.value - 1])}>
                          <span aria-hidden>{m.emoji}</span>
                          <span className="sr-only">{t(MOOD_KEYS[m.value - 1])}</span>
                        </span>
                      )}
                    </span>
                    <span dir="auto" className={`mt-1.5 block text-[0.9688rem] leading-relaxed whitespace-pre-line ${long && !expanded ? "line-clamp-3" : ""}`}>
                      {l.text}
                    </span>
                    {long && <span className="mt-1 block text-[0.8125rem] font-semibold text-mind">{expanded ? t("jr.less") : t("jr.more")}</span>}
                  </button>
                </Card>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
