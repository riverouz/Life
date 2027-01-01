import { addDays } from "../dates";
import { later, peekDuo } from "./store";
import type { LaterNote } from "./types";

/** Messages written now that arrive later. Nobody else knows about one until it does. */
export const zoneHere = (): string => Intl.DateTimeFormat().resolvedOptions().timeZone;
/** Seven in the morning of that day, where this phone is. */
export const sevenOn = (day: string): Date => new Date(`${day}T07:00:00`);
export function putLetter(body: string, at: Date | null, id: string = crypto.randomUUID()): Promise<void> {
  const s = peekDuo();
  const iso = at && Number.isFinite(at.getTime()) ? at.toISOString() : null;
  const row: LaterNote = { id, body: body.trim(), at: iso, created_at: s.letters.find((l) => l.id === id)?.created_at ?? new Date().toISOString() };
  return later("letter_put", { p_id: id, p_body: row.body, p_at: row.at, p_zone: zoneHere() }, ["letters"], { letters: [...s.letters.filter((l) => l.id !== id), row] });
}
export const dropLetter = (id: string): Promise<void> => later("letter_drop", { p_id: id }, ["letters"], { letters: peekDuo().letters.filter((l) => l.id !== id) });
/** When it goes: its own time, or the wedding morning. */
export const goesAt = (l: LaterNote, wedding: string | null): Date | null => {
  const d = l.at ? new Date(l.at) : wedding ? sevenOn(wedding) : null;
  return d && Number.isFinite(d.getTime()) ? d : null;
};
/** Still here: what has gone out already is a message in the chat, even if this phone hasn't asked again. */
export const waitingLetters = (list: readonly LaterNote[], wedding: string | null, now: number): LaterNote[] =>
  list.filter((l) => (goesAt(l, wedding)?.getTime() ?? Infinity) > now).sort((a, b) => (goesAt(a, wedding)?.getTime() ?? Infinity) - (goesAt(b, wedding)?.getTime() ?? Infinity));

export type When = "tomorrow" | "wedding" | "year" | "own";
/** The moments worth writing to, as long as they're still ahead. */
export function whens(today: string, wedding: string | null): { k: When; at: Date | null }[] {
  const year = wedding ? `${+wedding.slice(0, 4) + 1}${wedding.slice(4)}` : null;
  return [
    { k: "tomorrow", at: sevenOn(addDays(today, 1)) },
    ...(wedding && wedding > today ? [{ k: "wedding" as const, at: null }] : []),
    ...(year && year > today && year < addDays(today, 3600) ? [{ k: "year" as const, at: sevenOn(year.endsWith("02-29") ? `${year.slice(0, 5)}03-01` : year) }] : []),
    { k: "own", at: null },
  ];
}

/** Formats a compact bilingual countdown until a scheduled letter arrives, or null if past/invalid. */
export function formatLetterCountdown(targetMs: number, nowMs: number, lang: "en" | "ar"): string | null {
  if (!Number.isFinite(targetMs) || nowMs <= 0 || targetMs <= nowMs) return null;
  const mins = Math.max(1, Math.round((targetMs - nowMs) / 60_000));
  if (mins < 60) return lang === "ar" ? `بعد ${mins}د` : `in ${mins}m`;
  if (mins < 1440) {
    const hrs = Math.round(mins / 60);
    return lang === "ar" ? `بعد ${hrs}س` : `in ${hrs}h`;
  }
  const days = Math.round(mins / 1440);
  return lang === "ar" ? `بعد ${days} يوم` : `in ${days}d`;
}

