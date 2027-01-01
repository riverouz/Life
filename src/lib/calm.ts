import type { Day } from "./dates";
import type { Entry } from "./db";

/** Minutes spent on calm: breathing, and the short practices that lead back into the room. */
export const CALM_KINDS = ["breathe", "calm"] as const;
/** What a practice that was left early still counts for: whole minutes, and none under half a minute. */
export const calmMinutes = (secs: number): number => (!Number.isFinite(secs) || secs < 30 ? 0 : Math.max(1, Math.round(secs / 60)));
export function calmDays(rows: readonly Pick<Entry, "day" | "data" | "deleted">[]): Map<Day, number> {
  const out = new Map<Day, number>();
  for (const e of rows) { const n = Number(e.data.minutes); if (e.day && !e.deleted && Number.isFinite(n) && n > 0) out.set(e.day, (out.get(e.day) ?? 0) + n); }
  return out;
}

const CLOCK_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;
const minutes = (hhmm: string) => {
  const m = CLOCK_RE.exec(hhmm);
  return m ? Number(m[1]) * 60 + Number(m[2]) : NaN;
};
const hhmm = (m: number) => {
  if (!Number.isFinite(m)) return "00:00";
  const x = ((Math.round(m) % 1440) + 1440) % 1440;
  return `${String(Math.floor(x / 60)).padStart(2, "0")}:${String(x % 60).padStart(2, "0")}`;
};
/** When to be asleep for a night as long as one wants, before getting up at `wake`. */
export const asleepBy = (wake: string, hours: number): string => {
  const w = minutes(wake);
  return Number.isFinite(w) && Number.isFinite(hours) ? hhmm(w - hours * 60) : "23:00";
};

export type NightAt = { /** Minutes after midnight of the evening it began. */ bed: number; wake: string };
export const NIGHT_KIND = "nightAt";
export const nightAtId = (day: Day) => `night-at|${day}`;
/** A night told by hand, from its entry. */
export function nightAtOf(e: Pick<Entry, "data" | "deleted"> | undefined): NightAt | null {
  if (!e || e.deleted) return null;
  const bed = Number(e.data.bed), wake = String(e.data.wake ?? "");
  return Number.isFinite(bed) && CLOCK_RE.test(wake) && nightHours({ bed, wake }) > 0 ? { bed, wake } : null;
}
/** How long that night was. */
export const nightHours = (n: NightAt): number => {
  const w = minutes(n.wake);
  return Number.isFinite(w) && Number.isFinite(n.bed) ? (1440 + w - n.bed) / 60 : 0;
};
/** An hour of the evening or the small hours, on the scale of the evening the night began: 23:30 is 1410, 1:15 is 1515. */
export const evening = (m: number): number => (m < 960 ? m + 1440 : m);
/** Told by hand and still true: once the hours of that night are changed by themselves, its two ends say nothing any more. */
export const nightHolds = (n: NightAt, hours: number | null | undefined): boolean => hours != null && Number.isFinite(hours) && Math.abs(nightHours(n) - hours) < 0.05;
