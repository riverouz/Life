import type { Day } from "./dates";
import type { Entry } from "./db";

// The journal: one entry a day, as long as you like, with the day's mood beside it.
// Entries live as "journal" entries (older ones, made by the earlier mood journal, may be
// several a day). The old one-line day notes stay where they are and read as entries too.

export const JOURNAL_KIND = "journal";
export const journalId = (day: Day) => `journal|${day}`;
export const JOURNAL_MAX = 4000;

export interface JournalLine {
  id: string;
  day: Day;
  text: string;
  mood: number | null;
}

/** Every entry with words in it, newest day first. A day note shows only when that day has no entry. */
export function journalLines(entries: readonly Entry[], notes: ReadonlyMap<Day, string>): JournalLine[] {
  const out: JournalLine[] = [];
  const days = new Set<Day>();
  for (const e of entries) {
    const text = typeof e.data.text === "string" ? e.data.text.trim() : "";
    if (!e.day || !text || e.deleted) continue;
    const mood = typeof e.data.mood === "number" && e.data.mood >= 1 && e.data.mood <= 5 ? e.data.mood : null;
    out.push({ id: e.id, day: e.day, text, mood });
    days.add(e.day);
  }
  for (const [day, body] of notes) {
    const text = body.trim();
    if (text && !days.has(day)) out.push({ id: `note|${day}`, day, text, mood: null });
  }
  return out.sort((a, b) => b.day.localeCompare(a.day) || a.id.localeCompare(b.id));
}

/** Folds case, Arabic diacritics and letter variants, so "احمد" finds "أحمد". */
export function foldText(s: string): string {
  return s
    .toLocaleLowerCase()
    .normalize("NFKD")
    .replace(/[ً-ٰٟـ]/g, "")
    .replace(/[آأإ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/[̀-ͯ]/g, "");
}

/** Entries whose words hold every word of the query. An empty query keeps them all. */
export function searchJournal(lines: readonly JournalLine[], query: string): JournalLine[] {
  const words = foldText(query).split(/\s+/).filter(Boolean);
  if (!words.length) return [...lines];
  return lines.filter((l) => {
    const hay = foldText(l.text);
    return words.every((w) => hay.includes(w));
  });
}

export type JournalMoodFilter = "all" | "good" | "low";

/** Filters journal entries by recorded mood bucket. */
export function filterJournalByMood(lines: readonly JournalLine[], filter: JournalMoodFilter): JournalLine[] {
  if (filter === "all") return [...lines];
  if (filter === "good") return lines.filter((l) => l.mood !== null && l.mood >= 4);
  return lines.filter((l) => l.mood !== null && l.mood <= 2);
}

/** Today's question, the same all day and different each day. */
export const JOURNAL_PROMPTS = ["jr.p1", "jr.p2", "jr.p3", "jr.p4", "jr.p5", "jr.p6", "jr.p7", "jr.p8"] as const;
export function promptFor(day: Day, shift = 0): (typeof JOURNAL_PROMPTS)[number] {
  const n = Number(day.replaceAll("-", "")) + shift;
  return JOURNAL_PROMPTS[((n % JOURNAL_PROMPTS.length) + JOURNAL_PROMPTS.length) % JOURNAL_PROMPTS.length];
}

/** Counts whitespace-separated words in a journal entry (0 when blank). */
export function countJournalWords(text: string): number {
  const trimmed = text.trim();
  return trimmed ? trimmed.split(/\s+/).length : 0;
}
