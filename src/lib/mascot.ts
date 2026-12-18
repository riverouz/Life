import type { FalconMood } from "@/components/mascot/Falcon";

export type Lang = "en" | "ar";

export interface MoodInput {
  /** Share of today's list done, 0..1. */
  score: number;
  /** Local hour, 0–23. */
  hour: number;
  /** Days to the wedding. */
  left: number;
}

/** How the falcon feels right now: late = sleepy, done = cheering, a slow evening = gently worried. */
export function falconMood({ score, hour, left }: MoodInput): FalconMood {
  if (hour >= 23 || hour < 5) return "sleepy";
  if (score >= 1) return "cheer";
  if (score >= 0.6) return "proud";
  if (score >= 0.25) return "happy";
  if (hour >= 19) return "worried";
  if (left >= 0 && left <= 7) return "focus";
  return "idle";
}

const LINES: Record<FalconMood, Record<Lang, string[]>> = {
  idle: {
    en: ["One small thing and we're moving.", "Pick the easiest one first.", "I'm with you. What's first?", "No rush. Start anywhere."],
    ar: ["شي صغير واحد وننطلق.", "ابدي بأسهل واحد.", "أنا وياك. شنو أول شي؟", "ماكو استعجال. ابدي من أي مكان."],
  },
  happy: {
    en: ["That's the way. Keep going.", "Nice start. Don't stop now.", "Look at you go.", "Good. One more?"],
    ar: ["هيج الشغل. كمّل.", "بداية حلوة. لا توقف.", "شوف شلون ماشي.", "زين. واحد بعد؟"],
  },
  proud: {
    en: ["More than halfway. Proud of you.", "This is what a good day looks like.", "Steady wins weddings.", "Almost there."],
    ar: ["عدّيت النص. فخور بيك.", "هذا شكل اليوم الزين.", "الثبات هو السر.", "قربنا."],
  },
  cheer: {
    en: ["The whole list. Today counted!", "Perfect day. Go rest.", "That's a full day. Well done.", "You did everything. I'm out of words."],
    ar: ["كل القائمة! اليوم انحسب.", "يوم كامل. ارتاح.", "خلّصت كلشي. عاش.", "سويت كلشي. ما عندي كلام."],
  },
  sleepy: {
    en: ["It's late. The rest can wait.", "Sleep is part of the plan.", "Eyes closed counts as progress.", "Goodnight. See you in the morning."],
    ar: ["صار وكت متأخر. الباقي يصبر.", "النوم جزء من الخطة.", "النوم تقدم هم.", "تصبح على خير. نشوفك الصبح."],
  },
  worried: {
    en: ["Not too late. One thing still helps.", "Pick one small thing before bed.", "A rough day is still a day. Try one.", "Easy does it. One step."],
    ar: ["ما فات الوقت. شي واحد يفيد.", "اختار شي صغير قبل النوم.", "اليوم الصعب هم يوم. جرّب واحد.", "على راحتك. خطوة وحدة."],
  },
  focus: {
    en: ["Final stretch. Sleep, water, calm.", "Nothing new now. Just the basics.", "Steady. You've done the hard part.", "Breathe. It's nearly here."],
    ar: ["آخر الطريق. نوم وماي وهدوء.", "ماكو جديد هسه. الأساسيات بس.", "ثابت. خلّصت الجزء الصعب.", "تنفّس. قرب."],
  },
};

/** A line for the falcon's bubble. Steady through the day, a new one tomorrow. */
export function falconLine(mood: FalconMood, lang: Lang, dayNumber: number): string {
  const options = LINES[mood][lang];
  return options[Math.abs(dayNumber) % options.length];
}

export type Reaction = "tick" | "water" | "waterGoal" | "stand" | "log" | "all" | "workout" | "breathe" | "pet";

const REACTIONS: Record<Reaction, { mood: FalconMood; en: string[]; ar: string[] }> = {
  tick: { mood: "happy", en: ["Nice!", "Got it.", "One down.", "Yes!"], ar: ["حلو!", "تمام.", "واحد خلص.", "عاش!"] },
  water: { mood: "happy", en: ["Glug glug 💧", "Hydrated.", "Good sip."], ar: ["غلغل 💧", "ماي زين.", "زين."] },
  waterGoal: { mood: "cheer", en: ["Water goal done! 💧", "Full tank. Well done.", "That's the whole bottle count!"], ar: ["خلّصت هدف الماي! 💧", "التانكي مليان. عاش.", "كمّلت كل الماي!"] },
  stand: { mood: "happy", en: ["Legs say thanks.", "Up and moving.", "Good stretch."], ar: ["رجولك تشكرك.", "قمت وتحركت.", "زين."] },
  log: { mood: "proud", en: ["Logged.", "Noted.", "Thanks for telling me."], ar: ["انسجل.", "تمام.", "شكراً."] },
  all: { mood: "cheer", en: ["THE WHOLE LIST! 🎉", "Perfect day!"], ar: ["كل القائمة! 🎉", "يوم كامل!"] },
  workout: { mood: "proud", en: ["Strong. 💪", "That's a workout."], ar: ["قوي. 💪", "هذا تمرين."] },
  breathe: { mood: "happy", en: ["Calm.", "Good breaths."], ar: ["هدوء.", "نفس زين."] },
  pet: {
    mood: "cheer",
    en: [
      "Hey! Feathers, not a button.",
      "That tickles. Now go drink some water.",
      "Falcons don't do hugs. Fine, one.",
      "I flew all the way here for this wedding. Don't make me fly back.",
      "You tap me, I tap your goals. Deal?",
      "Careful, I'm the best man.",
      "Poke me once more and I'm telling everyone you skipped leg day.",
      "Easy, these feathers are for the wedding photos.",
      "Did you drink water, or are you just here to poke me?",
      "Tap me again and I'll tell your mother-in-law about the kleicha.",
      "I'm a falcon, not a button. Okay, I live in a phone. Still a falcon.",
    ],
    ar: [
      "هاي! ريش، مو دكمة.",
      "كتلتني ضحك. هسه روح اشرب ماي.",
      "الصقور ما تحضن. زين، وحدة بس.",
      "جيت طاير للعرس، لا تخليني أرجع.",
      "انت تدگني، وآني أدگ أهدافك. اتفقنا؟",
      "دير بالك، آني الإشبين.",
      "دگني مرة لخ وأگول للكل إنك ما تمرنت رجول.",
      "على كيفك، هالريش للصور مال العرس.",
      "شربت ماي لو بس جاي تدگني؟",
      "دگني مرة ثانية وأگول لحماتك عن الكليچة.",
      "آني صقر، مو دكمة. زين، ساكن بموبايل. بس بعدني صقر.",
    ],
  },
};

/** Lines that tell you to drink: skipped while fasting. */
const DRINK_RE = /water|ماي/i;

export function reactionFor(kind: Reaction, lang: Lang, n: number, fasting = false): { mood: FalconMood; text: string } {
  const r = REACTIONS[kind];
  const list = fasting && kind === "pet" ? r[lang].filter((line) => !DRINK_RE.test(line)) : r[lang];
  return { mood: r.mood, text: list[Math.abs(n) % list.length] };
}

/** The window event the falcon listens for. */
export const FALCON_EVENT = "life:falcon";
export function falconReact(kind: Reaction) {
  if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent(FALCON_EVENT, { detail: kind }));
}

/** A line of his own for a moment that matters (a run growing, the day closing). An i18n key. */
export type SayKey = "say.run" | "say.dayDone" | "say.dayDoneRun" | "say.dayDoneNight";
export interface Say {
  key: SayKey;
  n?: number;
  mood: FalconMood;
}
export function falconSay(say: Say) {
  if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent(FALCON_EVENT, { detail: say }));
}

/**
 * What Saqr says when the first tick of the day lands: the run it extends, if it's worth a word.
 * Marks get the big cheer on open (hello.streak), so this covers the plain days in between.
 */
export function firstTickSay(runBefore: number): Say | null {
  const n = runBefore + 1;
  if (n < 2) return null;
  return { key: "say.run", n, mood: n >= 7 ? "cheer" : "proud" };
}

/** His line when the last row of the day is ticked: late, with a run, or plain. */
export function dayDoneSay(run: number, hour: number): Say {
  if (hour >= 22 || hour < 5) return { key: "say.dayDoneNight", mood: "sleepy" };
  if (run >= 3) return { key: "say.dayDoneRun", n: run, mood: "cheer" };
  return { key: "say.dayDone", mood: "cheer" };
}

/**
 * A line that fits the day better than the stock ones: a short night or a dry morning.
 * Returns an i18n key, or null when nothing stands out.
 */
export function heroNudge({
  sleep,
  water,
  hour,
  sinceWeigh = null,
  month = 0,
  goal = 0,
  fasting = false,
  steps = null,
  resting = null,
  restingUsual = null,
  bigDay = false,
}: {
  sleep: number | null;
  water: number;
  hour: number;
  /** Days since the last weigh-in, null with none. */
  sinceWeigh?: number | null;
  /** 1..12, for the summer heat line. */
  month?: number;
  /** Daily water goal in units. */
  goal?: number;
  /** Ramadan: no water lines while fasting. */
  fasting?: boolean;
  /** Today's steps from the watch so far. */
  steps?: number | null;
  /** This morning's resting heart rate, and your usual one. */
  resting?: number | null;
  restingUsual?: number | null;
  /** A fitting, the wedding eve or the day: a calm check is on the list. */
  bigDay?: boolean;
}): "nudge.shortNight" | "nudge.bigCalm" | "nudge.restingUp" | "nudge.weigh" | "nudge.lowSteps" | "nudge.noWater" | "nudge.heat" | null {
  const morning = hour >= 5 && hour < 14;
  // The short-night line was about coffee once; it stays quiet while fasting.
  if (!fasting && sleep != null && sleep > 0 && sleep < 6 && morning) return "nudge.shortNight";
  const restingHigh = resting != null && restingUsual != null && resting >= restingUsual + 6;
  // On a big day a raised heart rate is most likely nerves: point to the calm check, any time of day.
  if (bigDay && restingHigh && hour >= 5 && hour < 23) return "nudge.bigCalm";
  // A resting heart rate well over your usual often means a cold coming, stress or a short night.
  if (resting != null && restingUsual != null && resting >= restingUsual + 6 && morning) return "nudge.restingUp";
  if (sinceWeigh != null && sinceWeigh >= 4 && hour >= 5 && hour < 11) return "nudge.weigh";
  if (fasting) return null;
  // A quiet afternoon on the watch: a short walk before evening.
  if (steps != null && steps < 2500 && hour >= 15 && hour < 20) return "nudge.lowSteps";
  if (water === 0 && hour >= 11 && hour < 20) return "nudge.noWater";
  // June to September afternoons: the heat takes water faster than you think.
  if (month >= 6 && month <= 9 && goal > 0 && water < goal / 2 && hour >= 12 && hour < 18) return "nudge.heat";
  return null;
}

/** Run lengths worth a word from Saqr. */
export const RUN_MARKS = [3, 5, 7, 10, 14, 21, 30, 45, 60, 75, 90, 100] as const;

export type HelloKey =
  | "hello.countdown"
  | "hello.streak"
  | "hello.back"
  | "hello.fresh"
  | "hello.keepRun"
  | "nudge.shortNight"
  | "nudge.bigCalm"
  | "nudge.restingUp"
  | "nudge.lowSteps"
  | "nudge.weigh"
  | "nudge.noWater"
  | "nudge.heat";

export interface Hello {
  key: HelloKey;
  n?: number;
  mood: FalconMood;
}

/** True on days-left counts worth naming: every 25, two months, two weeks, and each of the last ten. */
export function countdownMark(left: number): boolean {
  if (left <= 1) return false; // the wedding cards take over from here
  if (left === 100 || left === 50 || left === 30 || left === 7) return false; // the milestone cheer says it
  return left % 25 === 0 || left === 60 || left === 14 || left <= 10;
}

/**
 * What Saqr says when Today opens. A streak worth naming, a welcome back after days away,
 * a countdown mark, a run that still needs today's tick, or one of the day's nudges.
 * Null when nothing stands out, and then he stays quiet.
 */
export function saqrHello({
  run,
  activeToday,
  activeYesterday,
  activeDayBefore = false,
  everActive,
  left,
  hour,
  nudge,
}: {
  /** Days in a row with at least one tick, counting today if it has one. */
  run: number;
  activeToday: boolean;
  activeYesterday: boolean;
  /** A tick two days ago: then only yesterday was missed. */
  activeDayBefore?: boolean;
  /** Any tick before today. */
  everActive: boolean;
  left: number;
  hour: number;
  nudge: ReturnType<typeof heroNudge>;
}): Hello | null {
  if (hour >= 23 || hour < 5) return null; // let him sleep
  if (!activeToday && !activeYesterday && everActive) {
    // Only yesterday slipped: a new run, said kindly. Longer gaps get the welcome back.
    return activeDayBefore ? { key: "hello.fresh", mood: "happy" } : { key: "hello.back", mood: "happy" };
  }
  if (activeToday && (RUN_MARKS as readonly number[]).includes(run)) return { key: "hello.streak", n: run, mood: "cheer" };
  if (countdownMark(left)) return { key: "hello.countdown", n: left, mood: left <= 10 ? "focus" : "proud" };
  if (!activeToday && run >= 3 && hour >= 17) return { key: "hello.keepRun", n: run, mood: "worried" };
  if (nudge) return { key: nudge, mood: "idle" };
  return null;
}
