import { normalizeAuto, type Auto } from "./auto";
import type { Day } from "./dates";

/** Everything the newer features remember about how you like things. One synced entry. */
export interface Prefs {
  /** Target bedtime and wake-up, "HH:MM". */
  bedtime: string;
  wake: string;
  /** When you usually train, "HH:MM": where the workout sits on Today's timeline. */
  gymAt: string;
  /** Minutes before bed to put the phone down. */
  screenOffMin: number;
  /** No tea or coffee after this time. */
  caffeineCutoff: string;
  /** Fewer sounds and buzzes, no celebrations, calmer wording. */
  quiet: boolean;
  /** Ramadan: meals are suhoor and iftar, water moves to the night. */
  ramadan: boolean;
  suhoor: string;
  iftar: string;
  /** Travelling: the list drops gym, stands and supplements and pings stop. */
  travel: boolean;
  fasting: { on: boolean; window: "12:12" | "14:10" | "16:8" | "18:6"; start: string };
  /** The last week before the wedding: calmer, sleep and water first. */
  finalWeek: "auto" | "on" | "off";
  notify: {
    water: boolean;
    waterEveryMin: number;
    bedtime: boolean;
    supplements: boolean;
    stretch: boolean;
    /** A gentle word when a game or a plate has waited for hours. */
    waiting: boolean;
    /** The evening check-in reminder, and when. */
    checkin: boolean;
    checkinAt: string;
  };
  /** An hour before bed, Today dims and shows only tonight's rows. */
  windDownMode: boolean;
  /** Whose wedding prep this phone keeps: the groom's (suit, beard) or the bride's (dress, henna, makeup). */
  role: "groom" | "bride";
  /** Milestones and badges already celebrated, so each fires once. */
  seen: string[];
  /** What you call your falcon. */
  falconName: string;
  /** What Saqr calls you in the greeting. Empty: no name. */
  myName: string;
  /** Wedding-day timeline: "HH:MM" + what happens. */
  timeline: { id: string; time: string; label: string }[];
  /** When you'll get up on the wedding day, "HH:MM"; empty to guess from the timeline. */
  weddingWake: string;
  /** Grooming steps you've switched off. */
  groomOff: string[];
  /** What the falcon wears on his head (unlocked by active days). */
  accessory: Accessory;
  /** Care cards you've hidden ("tip", "speech", ...). */
  careHidden: string[];
  /** After bedtime, warm the whole screen a little so late scrolling is gentler. */
  nightTint: boolean;
  /** How many meals a normal day has: 1, 2 or 3, or 0 when it varies. */
  mealsPerDay: number;
  /** Habits that tick themselves once something noted anyway gets there, by habit id (see auto.ts). */
  auto: Record<string, Auto>;
  /** The habit or task that leads the pile on Home on these days: picked in the evening, or for a week in its story. */
  first: First | null;
  /** What a day aims for, where a hand has set it. Left out: the usual one (stats.ts USUAL_GOAL). */
  goals: Goals;
}
export type Goals = { steps?: number; sleep?: number };
export type First = { id: string; from: Day; to: Day };
/** What leads on a day, if anything was picked for it. */
export const firstOn = (f: First | null, day: Day): string | null => (f && day >= f.from && day <= f.to ? f.id : null);

export const ACCESSORIES = ["none", "shades", "shemagh", "crown"] as const;
export type Accessory = (typeof ACCESSORIES)[number];
/** Days with something done before each one unlocks. */
export const ACCESSORY_DAYS: Record<Accessory, number> = { none: 0, shades: 3, shemagh: 7, crown: 21 };

export const DEFAULT_PREFS: Prefs = {
  bedtime: "23:00",
  wake: "07:00",
  gymAt: "18:00",
  screenOffMin: 45,
  caffeineCutoff: "14:00",
  quiet: false,
  ramadan: false,
  suhoor: "03:30",
  iftar: "18:00",
  travel: false,
  fasting: { on: false, window: "16:8", start: "12:00" },
  finalWeek: "auto",
  notify: { water: false, waterEveryMin: 90, bedtime: true, supplements: true, stretch: false, waiting: true, checkin: true, checkinAt: "21:30" },
  windDownMode: true,
  role: "groom",
  seen: [],
  falconName: "",
  myName: "",
  timeline: [],
  weddingWake: "",
  groomOff: [],
  accessory: "none",
  careHidden: [],
  nightTint: true,
  mealsPerDay: 3,
  auto: {},
  first: null,
  goals: {},
};

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;
const hhmm = (v: unknown, fallback: string) => (typeof v === "string" && HHMM.test(v) ? v : fallback);
const bool = (v: unknown, fallback: boolean) => (typeof v === "boolean" ? v : fallback);
const num = (v: unknown, lo: number, hi: number, fallback: number) =>
  typeof v === "number" && Number.isFinite(v) ? Math.min(hi, Math.max(lo, Math.round(v))) : fallback;
const obj = (v: unknown): Record<string, unknown> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const strs = (v: unknown, max: number) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string").slice(0, max) : []);

const DAY = /^\d{4}-\d{2}-\d{2}$/;
function firstFrom(raw: unknown): First | null {
  const f = obj(raw);
  return typeof f.id === "string" && f.id.length <= 80 && DAY.test(String(f.from)) && DAY.test(String(f.to)) ? { id: f.id, from: String(f.from), to: String(f.to) } : null;
}

/** Limits a goal set by hand stays within, and how far one press moves it. */
export const GOAL_STEP = { steps: { by: 500, min: 1000, max: 30000 }, sleep: { by: 0.25, min: 4, max: 12 } } as const;
function goalsFrom(raw: unknown): Goals {
  const g = obj(raw), out: Goals = {};
  for (const k of ["steps", "sleep"] as const) { const v = g[k], l = GOAL_STEP[k]; if (typeof v === "number" && Number.isFinite(v)) out[k] = Math.min(l.max, Math.max(l.min, Math.round(v / l.by) * l.by)); }
  return out;
}

/** Whatever was stored (older app, hand-edited, partly there) becomes a complete, valid Prefs. */
export function normalizePrefs(raw: unknown): Prefs {
  const r = obj(raw);
  const f = obj(r.fasting);
  const n = obj(r.notify);
  const d = DEFAULT_PREFS;
  const windows = ["12:12", "14:10", "16:8", "18:6"] as const;
  return {
    bedtime: hhmm(r.bedtime, d.bedtime),
    wake: hhmm(r.wake, d.wake),
    gymAt: hhmm(r.gymAt, d.gymAt),
    screenOffMin: num(r.screenOffMin, 0, 180, d.screenOffMin),
    caffeineCutoff: hhmm(r.caffeineCutoff, d.caffeineCutoff),
    quiet: bool(r.quiet, d.quiet),
    ramadan: bool(r.ramadan, d.ramadan),
    suhoor: hhmm(r.suhoor, d.suhoor),
    iftar: hhmm(r.iftar, d.iftar),
    travel: bool(r.travel, d.travel),
    fasting: {
      on: bool(f.on, d.fasting.on),
      window: (windows as readonly unknown[]).includes(f.window) ? (f.window as Prefs["fasting"]["window"]) : d.fasting.window,
      start: hhmm(f.start, d.fasting.start),
    },
    finalWeek: r.finalWeek === "on" || r.finalWeek === "off" ? r.finalWeek : "auto",
    notify: {
      water: bool(n.water, d.notify.water),
      waterEveryMin: num(n.waterEveryMin, 30, 240, d.notify.waterEveryMin),
      bedtime: bool(n.bedtime, d.notify.bedtime),
      supplements: bool(n.supplements, d.notify.supplements),
      stretch: bool(n.stretch, d.notify.stretch),
      waiting: bool(n.waiting, d.notify.waiting),
      checkin: bool(n.checkin, d.notify.checkin),
      checkinAt: hhmm(n.checkinAt, d.notify.checkinAt),
    },
    windDownMode: bool(r.windDownMode, d.windDownMode),
    role: r.role === "bride" ? "bride" : "groom",
    seen: strs(r.seen, 400),
    // The mascot became a cat: the old falcon's name falls back to the cat's.
    falconName: typeof r.falconName === "string" && !/^(saqr|صقر)$/i.test(r.falconName.trim()) ? r.falconName.slice(0, 20) : "",
    myName: typeof r.myName === "string" ? r.myName.trim().slice(0, 24) : "",
    timeline: (Array.isArray(r.timeline) ? r.timeline : [])
      .map((x) => obj(x))
      .filter((x) => typeof x.id === "string" && typeof x.label === "string" && HHMM.test(String(x.time)))
      .slice(0, 40)
      .map((x) => ({ id: String(x.id), time: String(x.time), label: String(x.label).slice(0, 80) })),
    weddingWake: typeof r.weddingWake === "string" && HHMM.test(r.weddingWake) ? r.weddingWake : "",
    groomOff: strs(r.groomOff, 40),
    accessory: (ACCESSORIES as readonly unknown[]).includes(r.accessory) ? (r.accessory as Accessory) : "none",
    careHidden: strs(r.careHidden, 40),
    nightTint: bool(r.nightTint, DEFAULT_PREFS.nightTint),
    mealsPerDay: num(r.mealsPerDay, 0, 3, d.mealsPerDay),
    auto: normalizeAuto(r.auto),
    first: firstFrom(r.first),
    goals: goalsFrom(r.goals),
  };
}

/** Add `minutes` to a "HH:MM" clock time, wrapping past midnight. */
export function shiftTime(time: string, minutes: number): string {
  const [h, m] = time.split(":").map(Number);
  const total = (((h * 60 + m + minutes) % 1440) + 1440) % 1440;
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

export const minutesOf = (time: string) => {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
};

export type { Day };
