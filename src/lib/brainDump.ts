import { addDays, weekday, type Day } from "./dates";
import { normalizeDigits } from "./num";

/**
 * "Clear your head": one thought per line, sorted on the phone with no outside service.
 * A line with "every", "daily" or two or more weekdays becomes a habit on those days;
 * anything else becomes a one-off task on the day it names (today when it names none).
 * A time ("7am", "16:30", "4 مساءً") becomes the reminder time.
 */
export type Sorted =
  | { kind: "habit"; name: string; emoji: string; days: string; time: string | null }
  | { kind: "task"; title: string; emoji: string; day: Day; time: string | null };

/** Sunday = 0, as Habit.days stores it. */
const DAY_WORDS: [number, RegExp][] = [
  [0, /\b(sun|sunday|sundays)\b|(?:^|\s)(?:و|ب)?(?:ال)?(?:أ|ا)حد(?=\s|$|،|,)/i],
  [1, /\b(mon|monday|mondays)\b|(?:^|\s)(?:و|ب)?(?:ال)?(?:إ|ا)ثنين(?=\s|$|،|,)/i],
  [2, /\b(tue|tues|tuesday|tuesdays)\b|(?:^|\s)(?:و|ب)?(?:ال)?ثلاثاء(?=\s|$|،|,)/i],
  [3, /\b(wed|weds|wednesday|wednesdays)\b|(?:^|\s)(?:و|ب)?(?:ال)?(?:أ|ا)ربعاء(?=\s|$|،|,)/i],
  [4, /\b(thu|thur|thurs|thursday|thursdays)\b|(?:^|\s)(?:و|ب)?(?:ال)?خميس(?=\s|$|،|,)/i],
  [5, /\b(fri|friday|fridays)\b|(?:^|\s)(?:و|ب)?(?:ال)?جمعة(?=\s|$|،|,)/i],
  [6, /\b(sat|saturday|saturdays)\b|(?:^|\s)(?:و|ب)?(?:ال)?سبت(?=\s|$|،|,)/i],
];
const EVERY_DAY = /\b(every ?day|daily|each day)\b|كل يوم|يوميًا|يوميا/i;
const EVERY = /\bevery\b|\beach\b|(?:^|\s)كل(?=\s)/i;
const AFTER_TOMORROW = /\bday after tomorrow\b|بعد غد|بعد باجر|عكب باجر/i;
const TOMORROW = /\btomorrow\b|غدًا|غدا|باجر|بكرة/i;
const TODAY_W = /\btoday\b|\btonight\b|(?:^|\s)اليوم(?=\s|$)|الليلة/i;

const PM_AR = /^(مساءً|مساء|م|المساء|بالليل|العصر|الظهر)$/;
const AM_AR = /^(صباحًا|صباحا|ص|الصبح|الصباح)$/;
// "7am", "7 pm", "7:30", "19:30", "at 7", "الساعة 4 مساءً"
const TIME_RE =
  /(?:\b(?:at)\s+|الساعة\s*)?(\d{1,2})(?::(\d{2}))?\s*(a\.?m\.?|p\.?m\.?|صباحًا|صباحا|مساءً|مساء|الصبح|الصباح|المساء|العصر|الظهر|بالليل|ص(?=\s|$)|م(?=\s|$))?/gi;

function findTime(line: string): { time: string; match: string } | null {
  for (const m of line.matchAll(TIME_RE)) {
    const [whole, hStr, mStr, suffix] = m;
    const hasAt = /^(at\s|الساعة)/i.test(whole.trim());
    if (!suffix && !mStr && !hasAt) continue; // "10 pages" is not a time
    let h = Number(hStr);
    const min = mStr ? Number(mStr) : 0;
    if (h > 23 || min > 59) continue;
    const sfx = (suffix ?? "").toLowerCase();
    const pm = /^p/.test(sfx) || PM_AR.test(sfx);
    const am = /^a/.test(sfx) || AM_AR.test(sfx);
    if (pm && h < 12) h += 12;
    if (am && h === 12) h = 0;
    // A bare "at 7" means the evening only when the morning would be odd for a plan: keep it as said.
    return { time: `${String(h).padStart(2, "0")}:${String(min).padStart(2, "0")}`, match: whole };
  }
  return null;
}

const EMOJI: [RegExp, string][] = [
  [/gym|workout|train|lift|تمرين|تمرّن|النادي|جيم/i, "🏋️"],
  [/walk|steps|مشي|امشِ|امش|خطوات/i, "🚶"],
  [/run|jog|ركض|اركض/i, "🏃"],
  [/read|book|قراءة|اقرأ|كتاب/i, "📖"],
  [/water|drink|ماء|اشرب/i, "💧"],
  [/dentist|teeth|أسنان|الأسنان|طبيب الأسنان/i, "🦷"],
  [/doctor|clinic|hospital|طبيب|دكتور|عيادة|مستشفى/i, "🩺"],
  [/call|phone|ring|اتصل|اتصال|كلّم|كلم/i, "📞"],
  [/buy|shop|order|get |اشترِ|اشتر|شراء|اطلب/i, "🛒"],
  [/flower|ورد|زهور/i, "💐"],
  [/sleep|bed|نوم|نم |السرير/i, "🌙"],
  [/pray|صلاة|صلِّ|صل /i, "🤲"],
  [/stretch|yoga|تمدد|تمدّد|يوغا/i, "🧘"],
  [/barber|haircut|حلاق|حلاقة/i, "💈"],
  [/suit|tailor|fitting|بدلة|خياط|خيّاط|قياس/i, "🤵"],
  [/pay|bill|bank|ادفع|فاتورة|بنك/i, "🧾"],
  [/email|mail|send|راسل|أرسل|ارسل|بريد/i, "✉️"],
  [/meet|meeting|اجتماع|موعد/i, "📅"],
  [/clean|tidy|نظّف|نظف|ترتيب|رتّب/i, "🧹"],
];
const emojiFor = (text: string, fallback: string) => EMOJI.find(([re]) => re.test(text))?.[1] ?? fallback;

const FILLER = /\b(every|each|on|at|daily|every ?day|today|tonight|tomorrow|and)\b|(?:^|\s)(كل|يوم|أيام|في|الساعة|و|يوميًا|يوميا|اليوم|غدًا|غدا|الليلة)(?=\s|$)/gi;

function cleanTitle(s: string): string {
  const t = s
    .replace(FILLER, " ")
    .replace(/[,،.;·\-–]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return t ? t[0].toUpperCase() + t.slice(1) : "";
}

/** The next day (today included) that falls on one of the weekdays. */
function nextOn(today: Day, days: number[]): Day {
  for (let i = 0; i < 7; i++) {
    const d = addDays(today, i);
    if (days.includes(weekday(d))) return d;
  }
  return today;
}

export function sortLine(raw: string, today: Day): Sorted | null {
  const line = normalizeDigits(raw).replace(/\s+/g, " ").trim();
  if (!line) return null;
  let rest = ` ${line} `;
  const found = findTime(line);
  if (found) rest = rest.replace(found.match, " ");
  const days: number[] = [];
  for (const [d, re] of DAY_WORDS) {
    if (re.test(rest)) {
      days.push(d);
      rest = rest.replace(new RegExp(re.source, "gi"), " ");
    }
  }
  const everyDay = EVERY_DAY.test(rest);
  const every = EVERY.test(rest);
  const afterTomorrow = AFTER_TOMORROW.test(rest);
  const tomorrow = !afterTomorrow && TOMORROW.test(rest);
  rest = rest
    .replace(new RegExp(EVERY_DAY.source, "gi"), " ")
    .replace(new RegExp(AFTER_TOMORROW.source, "gi"), " ")
    .replace(new RegExp(TOMORROW.source, "gi"), " ")
    .replace(new RegExp(TODAY_W.source, "gi"), " ");
  const title = cleanTitle(rest);
  if (!title) return null;
  const time = found?.time ?? null;
  if (everyDay || (every && !days.length)) return { kind: "habit", name: title, emoji: emojiFor(line, "✅"), days: "0123456", time };
  if (days.length >= 2 || (every && days.length)) {
    return { kind: "habit", name: title, emoji: emojiFor(line, "✅"), days: [...days].sort().join(""), time };
  }
  const day = afterTomorrow ? addDays(today, 2) : tomorrow ? addDays(today, 1) : days.length ? nextOn(today, days) : today;
  return { kind: "task", title, emoji: emojiFor(line, "📌"), day, time };
}

export function sortDump(text: string, today: Day): Sorted[] {
  return text
    .split(/\n+/)
    .slice(0, 20)
    .map((l) => sortLine(l, today))
    .filter((x): x is Sorted => x != null);
}

/** Entries of kind "task": a one-off thing for one day, ticked like a habit. */
export const TASK_KIND = "task";
export interface Task {
  id: string;
  title: string;
  emoji: string;
  day: Day;
  time: string | null;
  done: boolean;
}

export function tasksOf(rows: { id: string; day: Day | null; data: Record<string, unknown>; deleted?: boolean }[] | undefined): Task[] {
  return (rows ?? [])
    .filter((r) => !r.deleted && r.day && typeof r.data.title === "string")
    .map((r) => ({
      id: r.id,
      title: String(r.data.title).slice(0, 80),
      emoji: typeof r.data.emoji === "string" ? r.data.emoji : "📌",
      day: r.day as Day,
      time: typeof r.data.time === "string" && /^\d{2}:\d{2}$/.test(r.data.time) ? r.data.time : null,
      done: r.data.done === true,
    }));
}

/** Today's tasks, and undone ones from the last week carried forward so nothing slips. */
export function tasksFor(tasks: Task[], today: Day): Task[] {
  const from = addDays(today, -7);
  return tasks
    .filter((x) => x.day === today || (!x.done && x.day < today && x.day >= from))
    .sort((a, b) => (a.time ?? "99").localeCompare(b.time ?? "99") || a.title.localeCompare(b.title));
}
