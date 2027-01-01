import { addDays, type Day } from "../dates";
import type { Night } from "./types";

/**
 * Good night: each tucks in and may leave a note. It opens on the other phone once they're up, and
 * the phone knows that from being left alone: the first time Life is opened after three hours
 * without it, from four in the morning on. By noon everybody is up.
 */
const HOUR = 3_600_000;
export const AWAY = 3 * HOUR;
const local = (d: Date): Day => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
/** The evening a moment belongs to: one in the morning is still last night. */
export const nightOf = (d: Date): Day => (d.getHours() < 12 ? addDays(local(d), -1) : local(d));

/** Whether this phone's person has slept, `away` being how long Life was closed before now. */
export function isUp(now: Date, away: number): boolean {
  const h = now.getHours();
  return h >= 4 && h < 20 && (away >= AWAY || h >= 12);
}
/** Late enough to say good night: from nine, and on into the morning for whoever hasn't slept yet. */
export function isLate(now: Date, up: boolean): boolean {
  const h = now.getHours();
  return h >= 21 || h < 4 || (h < 11 && !up);
}

export type NightView = {
  night: Day;
  /** In bed and not up yet. */
  mine: boolean; theirs: boolean;
  /** I left them a note that they haven't read. */
  left: boolean;
  /** They left me one that I haven't read. */
  waits: boolean;
};
export function nightView(nights: readonly Night[], seat: 0 | 1 | undefined, now: Date): NightView {
  const night = nightOf(now);
  const of = (me: boolean) => nights.find((n) => n.night === night && (n.seat === seat) === me);
  const a = of(true), b = of(false);
  // Whoever said good night and wasn't in Life since is up by noon, as far as anyone can tell.
  const inBed = (n: Night | undefined) => {
    if (!n || n.up_at) return false;
    const bedMs = Date.parse(n.bed_at);
    return Number.isFinite(bedMs) && now.getTime() - bedMs < 13 * HOUR && !(now.getHours() >= 12 && now.getHours() < 20);
  };
  return { night, mine: inBed(a), theirs: inBed(b), left: !!a?.note_at && !a.post_id, waits: !!b?.note_at && !b.post_id };
}
/** The notes that open now, the newest last: usually one, more after days away. */
export const notesToOpen = (nights: readonly Night[], seat: 0 | 1 | undefined, now: Date): Night[] =>
  nights
    .filter((n) => {
      if (n.seat === seat || !n.note_at || n.post_id || n.night > nightOf(now)) return false;
      const ms = Date.parse(n.note_at);
      return Number.isFinite(ms) && now.getTime() - ms >= AWAY;
    })
    .sort((a, b) => a.night.localeCompare(b.night));

// ------------------------------------------------------------------ how long Life was closed
const KEY = "life-front";
let away: number | null = null;
/** Called while Life is in front of someone. The first call after a while away says how long that was. */
export function inFront(now = Date.now()): number {
  let last = 0;
  try {
    last = Number(localStorage.getItem(KEY)) || 0;
    localStorage.setItem(KEY, String(now));
  } catch {}
  const gap = last ? now - last : 0;
  if (away === null || gap >= AWAY) away = Math.max(gap, 0);
  return away;
}
/** How long Life was closed before this visit. */
export const awayFor = (): number => away ?? 0;
const UP = "life-up";
/** Whether this phone's person is up from the last night. Once they are, closing Life for a minute doesn't put them back to bed. */
export function wokeUp(now: Date): boolean {
  const night = nightOf(now);
  try {
    if (localStorage.getItem(UP) === night) return true;
    if (!isUp(now, awayFor())) return false;
    localStorage.setItem(UP, night);
    return true;
  } catch {
    return isUp(now, awayFor());
  }
}
