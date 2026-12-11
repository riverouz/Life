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

export type Reaction = "tick" | "water" | "stand" | "log" | "all" | "workout" | "breathe" | "pet";

const REACTIONS: Record<Reaction, { mood: FalconMood; en: string[]; ar: string[] }> = {
  tick: { mood: "happy", en: ["Nice!", "Got it.", "One down.", "Yes!"], ar: ["حلو!", "تمام.", "واحد خلص.", "عاش!"] },
  water: { mood: "happy", en: ["Glug glug 💧", "Hydrated.", "Good sip."], ar: ["غلغل 💧", "ماي زين.", "زين."] },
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
}): "nudge.shortNight" | "nudge.weigh" | "nudge.noWater" | "nudge.heat" | null {
  // The short-night line talks about coffee, so not while fasting.
  if (!fasting && sleep != null && sleep > 0 && sleep < 6 && hour >= 5 && hour < 14) return "nudge.shortNight";
  if (sinceWeigh != null && sinceWeigh >= 4 && hour >= 5 && hour < 11) return "nudge.weigh";
  if (fasting) return null;
  if (water === 0 && hour >= 11 && hour < 20) return "nudge.noWater";
  // June to September afternoons: the heat takes water faster than you think.
  if (month >= 6 && month <= 9 && goal > 0 && water < goal / 2 && hour >= 12 && hour < 18) return "nudge.heat";
  return null;
}
