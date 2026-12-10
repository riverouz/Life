// Which habits should ping right now. Shared by the closed-app job and the tests.
// A ping is once per habit per local day, in the three hours after its time.

export interface DueHabit {
  id: string;
  name: string;
  emoji: string;
  kind: string;
  startDay: string;
  remindAt: string | null;
  frequency: string | null;
  everyN: number | null;
  days: string | null;
  archived: boolean;
}

export interface DuePing {
  habitId: string;
  day: string;
  title: string;
  tag: string;
}

const WINDOW_MIN = 180;
const DAY_MS = 86_400_000;

function parseDay(day: string): number {
  const [y, m, d] = day.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
}

function daysBetween(a: string, b: string): number {
  return Math.round((parseDay(b) - parseDay(a)) / DAY_MS);
}

function weekday(day: string): number {
  return new Date(parseDay(day)).getUTCDay();
}

export function zonedNow(now: Date, tz: string): { day: string; minutes: number } {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: tz || "Asia/Baghdad",
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).formatToParts(now);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  let hour = Number(get("hour"));
  if (hour === 24) hour = 0;
  return {
    day: `${get("year")}-${get("month")}-${get("day")}`,
    minutes: hour * 60 + Number(get("minute") || 0),
  };
}

function isDue(habit: DueHabit, day: string): boolean {
  if (!habit.startDay || day < habit.startDay) return false;
  if (habit.frequency === "days") {
    const days = typeof habit.days === "string" ? habit.days : "0123456";
    return days.includes(String(weekday(day)));
  }
  const n = habit.frequency === "interval" ? Math.min(30, Math.max(1, Math.round(habit.everyN ?? 1))) : 1;
  return daysBetween(habit.startDay, day) % n === 0;
}

function minutesOf(hhmm: string): number | null {
  const m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(hhmm);
  if (!m) return null;
  return Number(m[1]) * 60 + Number(m[2]);
}

export function duePings(input: {
  now: Date;
  timezone: string;
  remindersEnabled: boolean;
  supplementsEnabled: boolean;
  habits: DueHabit[];
  doneKeys: ReadonlySet<string>;
  sentKeys: ReadonlySet<string>;
}): DuePing[] {
  if (!input.remindersEnabled) return [];
  const { day, minutes } = zonedNow(input.now, input.timezone);
  const out: DuePing[] = [];
  for (const habit of input.habits) {
    if (habit.archived) continue;
    if (habit.kind === "supplement" && !input.supplementsEnabled) continue;
    if (!habit.remindAt) continue;
    const at = minutesOf(habit.remindAt);
    if (at == null) continue;
    const late = minutes - at;
    if (late < 0 || late > WINDOW_MIN) continue;
    if (!isDue(habit, day)) continue;
    const key = `${habit.id}|${day}`;
    if (input.doneKeys.has(key) || input.sentKeys.has(key)) continue;
    const title = `${habit.emoji} ${habit.name}`.trim();
    out.push({ habitId: habit.id, day, title, tag: `life-${habit.id}-${day}` });
  }
  return out;
}

const PUSH_HOSTS = [/^fcm\.googleapis\.com$/, /^web\.push\.apple\.com$/, /^[a-z0-9-]+\.push\.services\.mozilla\.com$/, /^[a-z0-9-]+\.notify\.windows\.com$/];

/** Only real push services. Stops a saved address from being used as an open fetch. */
export function allowedPushEndpoint(endpoint: string): boolean {
  let url: URL;
  try {
    url = new URL(endpoint);
  } catch {
    return false;
  }
  if (url.protocol !== "https:") return false;
  return PUSH_HOSTS.some((re) => re.test(url.hostname));
}
