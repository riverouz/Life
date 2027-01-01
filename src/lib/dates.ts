// Calendar days are plain "YYYY-MM-DD" strings in the user's timezone.
// All arithmetic happens on UTC midnights so DST (or the lack of it) can't bite.

export const DEFAULT_TZ = "Asia/Baghdad";
const DAY_MS = 86_400_000;

export type Day = string; // YYYY-MM-DD

const formats = new Map<string, Intl.DateTimeFormat>();
/**
 * A formatter, made once and kept. Making one costs a phone about a millisecond, a hundred times what
 * using it does, and a page asks for hundreds. Use this instead of `toLocaleTimeString` and friends.
 */
export function dateFormat(locale: string, opts: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  const key = locale + JSON.stringify(opts);
  let f = formats.get(key);
  if (!f) formats.set(key, (f = new Intl.DateTimeFormat(locale, opts)));
  return f;
}

/** Today's calendar date in `tz` (default Baghdad). */
export function todayIn(tz: string = DEFAULT_TZ, now: Date = new Date()): Day {
  let fmt: Intl.DateTimeFormat;
  try {
    fmt = dateFormat("en-US", { timeZone: tz || DEFAULT_TZ, year: "numeric", month: "2-digit", day: "2-digit" });
  } catch {
    fmt = dateFormat("en-US", { timeZone: DEFAULT_TZ, year: "numeric", month: "2-digit", day: "2-digit" });
  }
  const safeNow = Number.isFinite(now.getTime()) ? now : new Date();
  const parts = fmt.formatToParts(safeNow);
  const get = (type: string) => parts.find((p) => p.type === type)!.value;
  return `${get("year")}-${get("month")}-${get("day")}`;
}

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

export function parseDay(day: Day): Date {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

export function toDay(date: Date): Day {
  return date.toISOString().slice(0, 10);
}

/** The day a moment falls on where this phone is. */
export const localDay = (iso: string): Day => {
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return todayIn();
  return toDay(new Date(ms - new Date(ms).getTimezoneOffset() * 60_000));
};

export function addDays(day: Day, n: number): Day {
  return toDay(new Date(parseDay(day).getTime() + n * DAY_MS));
}

/** Whole days from a to b (positive when b is later). */
export function daysBetween(a: Day, b: Day): number {
  return Math.round((parseDay(b).getTime() - parseDay(a).getTime()) / DAY_MS);
}

/** 0 = Sunday … 6 = Saturday */
export function weekday(day: Day): number {
  return parseDay(day).getUTCDay();
}

let dateLocale = "en-GB";

/** Arabic dates keep Western digits (10, not Eastern Arabic digits) so they match the kg and water numbers. */
export function setDateLocale(lang: "en" | "ar") {
  dateLocale = lang === "ar" ? "ar-IQ-u-nu-latn" : "en-GB";
}

export function formatDay(day: Day, opts: Intl.DateTimeFormatOptions): string {
  return dateFormat(dateLocale, { ...opts, timeZone: "UTC" }).format(parseDay(day));
}

/** Inclusive list of days from `from` to `to`. */
export function dayRange(from: Day, to: Day): Day[] {
  if (!ISO_DAY.test(from) || !ISO_DAY.test(to) || from > to) return [];
  const out: Day[] = [];
  for (let d = from; d <= to && out.length < 4000; d = addDays(d, 1)) out.push(d);
  return out;
}

export function monthStart(day: Day): Day {
  return `${day.slice(0, 7)}-01`;
}

export function addMonths(day: Day, n: number): Day {
  const d = parseDay(day);
  return toDay(new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + n, 1)));
}

export function monthEnd(day: Day): Day {
  return addDays(addMonths(day, 1), -1);
}

/** The real instant of `hh:mm` on `day` in `tz`. */
export function zonedTime(day: Day, hhmm: string, tz: string): Date {
  const [y, m, d] = day.split("-").map(Number);
  const [hh, mm] = hhmm.split(":").map(Number);
  let utc = Date.UTC(y, m - 1, d, hh, mm);
  const format = dateFormat("en-US", {
    timeZone: tz,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
  for (let i = 0; i < 3; i++) {
    const parts = format.formatToParts(new Date(utc));
    const get = (type: string) => Number(parts.find((p) => p.type === type)!.value);
    const shown = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"));
    const want = Date.UTC(y, m - 1, d, hh, mm);
    if (shown === want) break;
    utc += want - shown;
  }
  return new Date(utc);
}

/** The small "already said that day" notes of days before `before`. One is written for every reminder, and nothing else takes them away. */
export function staleKeys(keys: readonly string[], before: Day): string[] {
  return keys.filter((k) => { const m = /^life-(?:water|checkin|phone|mission|heavy|daydone|bednudge|monthago)[-:](\d{4}-\d{2}-\d{2})(?:-\d+)?$/.exec(k); return !!m && m[1] < before; });
}
