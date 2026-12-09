export const PLAN_START = "2026-12-09";

const WEEKDAYS_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;
const WEEKDAYS_LONG = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"] as const;
const MONTHS_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"] as const;
const MONTHS_LONG = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

export type Warning = "none" | "slipped" | "two";

export type Pace = {
  kgPerWeek: number;
  weeks: number;
  deltaKg: number;
  fast: boolean;
};

export function isISODate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const time = Date.parse(`${value}T00:00:00Z`);
  if (Number.isNaN(time)) return false;
  if (new Date(time).toISOString().slice(0, 10) !== value) return false;
  return value >= "2020-01-01" && value <= "2035-12-31";
}

export function diffDays(from: string, to: string): number {
  const start = Date.parse(`${from}T00:00:00Z`);
  const end = Date.parse(`${to}T00:00:00Z`);
  return Math.round((end - start) / 86_400_000);
}

export function addDays(iso: string, days: number): string {
  const time = Date.parse(`${iso}T00:00:00Z`) + days * 86_400_000;
  return new Date(time).toISOString().slice(0, 10);
}

export function weekday(iso: string): string {
  return WEEKDAYS_SHORT[new Date(`${iso}T00:00:00Z`).getUTCDay()] ?? "";
}

export function dateLabel(iso: string): string {
  const date = new Date(`${iso}T00:00:00Z`);
  return `${date.getUTCDate()} ${MONTHS_SHORT[date.getUTCMonth()] ?? ""}`;
}

export function longDate(iso: string): string {
  const date = new Date(`${iso}T00:00:00Z`);
  return `${WEEKDAYS_LONG[date.getUTCDay()] ?? ""} ${date.getUTCDate()} ${MONTHS_LONG[date.getUTCMonth()] ?? ""}`;
}

export function mediumDate(iso: string): string {
  const date = new Date(`${iso}T00:00:00Z`);
  return `${date.getUTCDate()} ${MONTHS_LONG[date.getUTCMonth()] ?? ""} ${date.getUTCFullYear()}`;
}

export function rangeLabel(start: string, end: string): string {
  const a = new Date(`${start}T00:00:00Z`);
  const b = new Date(`${end}T00:00:00Z`);
  const left = MONTHS_SHORT[a.getUTCMonth()] ?? "";
  const right = MONTHS_SHORT[b.getUTCMonth()] ?? "";
  if (a.getUTCMonth() === b.getUTCMonth() && a.getUTCFullYear() === b.getUTCFullYear()) {
    return `${a.getUTCDate()}–${b.getUTCDate()} ${left}`;
  }
  return `${a.getUTCDate()} ${left} – ${b.getUTCDate()} ${right}`;
}

export function weekStartFor(day: string, planStart: string): string {
  if (day <= planStart) return planStart;
  const block = Math.floor(diffDays(planStart, day) / 7);
  return addDays(planStart, block * 7);
}

export function visibleWeekStart(today: string, requested: string | null, planStart: string): string {
  const current = weekStartFor(today, planStart);
  if (!requested || !isISODate(requested)) return current;
  const snapped = weekStartFor(requested, planStart);
  const latest = weekStartFor(addDays(current, 7 * 16), planStart);
  if (snapped > latest) return latest;
  return snapped;
}

export function analyze(doneDays: readonly string[], today: string, planStart: string): {
  streak: number;
  warning: Warning;
  suggestFuel: boolean;
  weekNumber: number | null;
} {
  const done = new Set(doneDays);
  let streak = 0;
  let cursor = done.has(today) ? today : addDays(today, -1);
  for (let i = 0; i < 500; i += 1) {
    if (!done.has(cursor)) break;
    streak += 1;
    cursor = addDays(cursor, -1);
  }

  const yesterday = addDays(today, -1);
  const dayBefore = addDays(today, -2);
  let warning: Warning = "none";
  if (!done.has(today) && today >= planStart && yesterday >= planStart && !done.has(yesterday)) {
    warning = dayBefore >= planStart && !done.has(dayBefore) ? "two" : "slipped";
  }

  const weekNumber = today < planStart ? null : Math.floor(diffDays(planStart, today) / 7) + 1;

  let recent = 0;
  for (let i = 1; i <= 7; i += 1) {
    if (done.has(addDays(today, -i))) recent += 1;
  }
  const suggestFuel = today >= addDays(planStart, 7) && recent >= 5;

  return { streak, warning, suggestFuel, weekNumber };
}

export function greetingName(name: string): string {
  const clean = name.trim().replace(/\s+/g, " ");
  if (!clean || clean.includes("@")) return "";
  return (clean.split(" ")[0] ?? "").slice(0, 40);
}

export function greeting(hour: number, name: string): string {
  const who = greetingName(name);
  let base = "Good night";
  if (hour >= 5 && hour < 12) base = "Good morning";
  else if (hour >= 12 && hour < 17) base = "Good afternoon";
  else if (hour >= 17 && hour < 22) base = "Good evening";
  return who ? `${base}, ${who}.` : `${base}.`;
}

export function lede(input: {
  hour: number;
  weekNumber: number | null;
  todayDone: boolean;
  planStartLabel: string;
}): string {
  if (input.todayDone) return "Both done. That's the whole assignment.";
  if (input.weekNumber === null) {
    return `Week 1 starts ${input.planStartLabel}. Tonight can still count.`;
  }
  const late = input.hour >= 22 || input.hour < 5;
  if (late) return "Log it if you did it. The squares will still be here in the morning.";
  if (input.weekNumber === 1) return "Week 1. One bottle. Five minutes.";
  return "Same two things. They count more than a new plan.";
}

export function kicker(weekNumber: number | null, day: string): string {
  if (weekNumber === null) return "Before week 1";
  return `Week ${weekNumber} · ${weekday(day)} ${dateLabel(day)}`;
}

export function streakText(streak: number, todayDone: boolean): string {
  if (streak <= 0) return "No chain yet.";
  const days = streak === 1 ? "1 day" : `${streak} days`;
  if (todayDone) return `${days} in a row.`;
  return `${days} in a row. Today keeps it.`;
}

export function countdownText(days: number): string {
  if (days > 1) return `${days} days to go.`;
  if (days === 1) return "Tomorrow.";
  if (days === 0) return "Today.";
  return "That date has passed.";
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

export function paceInfo(latestKg: number, goalKg: number, today: string, weddingOn: string): Pace | null {
  const days = diffDays(today, weddingOn);
  if (days <= 0) return null;
  const deltaKg = round1(latestKg - goalKg);
  if (deltaKg <= 0) return null;
  const weeks = days / 7;
  const kgPerWeek = round2(deltaKg / weeks);
  return { kgPerWeek, weeks: round1(weeks), deltaKg, fast: kgPerWeek > 0.75 };
}

export function weightLine(
  latest: { day: string; kg: number } | null,
  start: { day: string; kg: number } | null,
): string {
  if (latest && start && latest.day !== start.day) {
    const delta = round1(latest.kg - start.kg);
    if (delta === 0) return `${formatKg(latest.kg)} kg on ${dateLabel(latest.day)}, same as the start.`;
    const direction = delta < 0 ? "down" : "up";
    return `${formatKg(latest.kg)} kg on ${dateLabel(latest.day)}, ${formatKg(Math.abs(delta))} kg ${direction} since ${dateLabel(start.day)}.`;
  }
  if (latest) return `${formatKg(latest.kg)} kg on ${dateLabel(latest.day)}.`;
  if (start) return `${formatKg(start.kg)} kg on ${dateLabel(start.day)}, the starting point. No new weigh-in yet.`;
  return "No weight written down yet.";
}

export function paceText(pace: Pace | null, atGoal: boolean, goalSet: boolean): string | null {
  if (!goalSet) return null;
  if (atGoal) return "The last number is at or under the goal you set.";
  if (!pace) return null;
  const speed = `${formatKg(pace.kgPerWeek)} kg a week`;
  if (pace.fast) {
    return `About ${speed} until the date you set. That's fast. Ask a doctor or a coach before you chase it.`;
  }
  return `About ${speed} until the date you set, if the goal stays.`;
}

export function formatKg(value: number): string {
  const rounded = round1(value);
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

export function swapFor(day: string, swaps: readonly string[]): string {
  const index = Math.floor(Date.parse(`${day}T00:00:00Z`) / 86_400_000);
  const mod = ((index % swaps.length) + swaps.length) % swaps.length;
  return swaps[mod] ?? swaps[0] ?? "";
}

export function cleanText(value: unknown, max: number): string {
  if (typeof value !== "string") return "";
  return value.replace(/[\u0000-\u001F\u007F]/g, "").trim().slice(0, max);
}

export function cleanNumber(value: unknown, min: number, max: number): number | null {
  if (value == null || value === "") return null;
  const parsed = typeof value === "number" ? value : typeof value === "string" ? Number(value) : Number.NaN;
  if (!Number.isFinite(parsed)) return null;
  const rounded = Math.round(parsed * 10) / 10;
  if (rounded < min || rounded > max) return null;
  return rounded;
}

export function cleanInt(value: unknown, min: number, max: number): number | null {
  if (value == null || value === "") return null;
  const parsed = typeof value === "number" ? value : typeof value === "string" ? Number(value) : Number.NaN;
  if (!Number.isFinite(parsed)) return null;
  const rounded = Math.round(parsed);
  if (rounded < min || rounded > max) return null;
  return rounded;
}

export function asDay(value: unknown): string | null {
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return value.toISOString().slice(0, 10);
  }
  if (typeof value === "string") {
    const day = value.slice(0, 10);
    return isISODate(day) ? day : null;
  }
  return null;
}

export function asNumber(value: unknown): number | null {
  if (value == null || value === "") return null;
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

export function asBool(value: unknown): boolean {
  return value === true || value === "t" || value === "true" || value === 1;
}
