"use client";

import { useDeferredValue, useMemo, useState } from "react";
import { formatDay } from "@/lib/dates";
import { vibrate } from "@/lib/haptics";
import { useEntries, useNotes, useToday } from "@/lib/hooks";
import { countWords, MOOD_KEYS } from "@/lib/i18n";
import { MOODS } from "@/lib/insights";
import { filterJournalByMood, JOURNAL_KIND, journalLines, searchJournal, type JournalMoodFilter } from "@/lib/journal";
import { openLog } from "@/lib/log";
import { useI18n } from "@/lib/useI18n";
import { Card, Skeleton } from "../ui";

export function isJournalEntryExpanded(id: string, openState: string | null, query: string, matchCount: number): boolean {
  if (openState === id) return true;
  if (openState === `-${id}`) return false;
  return query.trim() !== "" && matchCount <= 3;
}

export function toggleJournalEntryExpanded(id: string, currentlyExpanded: boolean): string {
  return currentlyExpanded ? `-${id}` : id;
}

/** Every journal page, newest first, with search, mood filter chips, and quick write button. */
export function JournalPanel() {
  const today = useToday();
  const { t, lang } = useI18n();
  const ar = lang === "ar";
  const entries = useEntries(JOURNAL_KIND);
  const notes = useNotes();
  const [query, setQuery] = useState("");
  const [moodFilter, setMoodFilter] = useState<JournalMoodFilter>("all");
  const q = useDeferredValue(query);
  const [open, setOpen] = useState<string | null>(null);
  const lines = useMemo(() => (entries && notes ? journalLines(entries, notes) : null), [entries, notes]);
  const shown = useMemo(() => (lines ? searchJournal(filterJournalByMood(lines, moodFilter), q) : []), [lines, moodFilter, q]);
  if (!lines) return <Skeleton className="h-40" />;

  if (!lines.length) {
    return (
      <Card className="st-paper text-center">
        <p className="text-3xl" aria-hidden>
          📓
        </p>
        <p className="mt-2 font-bold">{t("jr.empty")}</p>
        <p className="mt-1 text-[0.875rem] text-ink-3">{t("jr.emptySub")}</p>
        <button type="button" data-paper className="st-chip-btn mt-4" data-primary onClick={() => { vibrate("tap"); openLog("journal"); }}>
          {ar ? "✍️ اكتب اليوم" : "✍️ Write today"}
        </button>
      </Card>
    );
  }

  const words = lines.reduce((n, l) => n + l.text.split(/\s+/).filter(Boolean).length, 0);
  return (
    <>
      <Card className="st-paper">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-baseline gap-2">
            <p className="font-bold">{countWords(t("jr.count", { n: lines.length }), lang)}</p>
            <p className="text-[0.8125rem] text-ink-3 tabular-nums">{countWords(t("jr.words", { n: words }), lang)}</p>
          </div>
          <button type="button" data-paper className="st-chip-btn" data-primary onClick={() => { vibrate("tap"); openLog("journal"); }}>
            {ar ? "✍️ اكتب اليوم" : "✍️ Write today"}
          </button>
        </div>
        <div className="st-room-filter" style={{ marginTop: "0.7rem", marginBottom: "0.1rem" }} role="group" aria-label={ar ? "تصفية بالمزاج" : "Filter by mood"}>
          <button type="button" data-paper aria-pressed={moodFilter === "all"} onClick={() => { vibrate("tick"); setMoodFilter("all"); }}>{ar ? "الكل" : "All"}</button>
          <button type="button" data-paper aria-pressed={moodFilter === "good"} onClick={() => { vibrate("tick"); setMoodFilter("good"); }}>😊 4–5</button>
          <button type="button" data-paper aria-pressed={moodFilter === "low"} onClick={() => { vibrate("tick"); setMoodFilter("low"); }}>🌧️ 1–2</button>
        </div>
        <label className="mt-2.5 flex min-h-12 items-center gap-2 rounded-2xl border border-line bg-sunken px-3 focus-within:border-mind">
          <span aria-hidden className="text-ink-3">
            🔍
          </span>
          <input
            type="search"
            dir="auto"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape" && query) {
                e.preventDefault();
                e.stopPropagation();
                setQuery("");
              }
            }}
            placeholder={t("jr.search")}
            aria-label={t("jr.search")}
            className="min-w-0 flex-1 bg-transparent text-base outline-none"
          />
          {query && (
            <button type="button" data-paper className="st-chip-btn" style={{ padding: "0.15rem 0.5rem" }} aria-label={ar ? "مسح البحث" : "Clear search"} onClick={() => setQuery("")}>
              ×
            </button>
          )}
        </label>
      </Card>
      {shown.length === 0 ? (
        <p className="px-2 text-center text-ink-3">{t("jr.none")}</p>
      ) : (
        <ul className="space-y-3">
          {shown.slice(0, 200).map((l) => {
            const m = l.mood ? MOODS[l.mood - 1] : null;
            const long = l.text.length > 180 || l.text.split("\n").length > 3;
            const expanded = isJournalEntryExpanded(l.id, open, q, shown.length);
            return (
              <li key={l.id}>
                <Card className="st-paper journal-page">
                  <button
                    type="button"
                    data-paper={long || undefined}
                    disabled={!long}
                    aria-expanded={long ? expanded : undefined}
                    onClick={() => setOpen(toggleJournalEntryExpanded(l.id, expanded))}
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
