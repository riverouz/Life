// What a push says. It names what happened and never what is still sealed.
export type Ping = {
  kind: string;
  info?: { kind?: string; slot?: string; metric?: string; game?: string; face?: string; you?: boolean; job?: string; both?: boolean };
  lang?: string;
  from?: string | null;
  role?: string | null;
  body?: string | null;
};

const EN_SLOT: Record<string, string> = { breakfast: "breakfast", lunch: "lunch", dinner: "dinner", snack: "a snack" };
const AR_SLOT: Record<string, string> = { breakfast: "الفطور", lunch: "الغداء", dinner: "العشاء", snack: "وجبة خفيفة" };
const EN_GAME: Record<string, string> = { four: "Four in a row", dots: "Dots and boxes", pairs: "Pairs", draw: "Draw and guess", meld: "Same word", tug: "Tug of war" };
const AR_GAME: Record<string, string> = { four: "أربعة على خط", dots: "النقاط والمربعات", pairs: "الأزواج", draw: "ارسم وخمّن", meld: "الكلمة نفسها", tug: "شدّ الحبل" };
const EN_METRIC: Record<string, string> = { steps: "steps", sleep: "sleep", water: "water" };
const AR_METRIC: Record<string, string> = { steps: "الخطوات", sleep: "النوم", water: "الماء" };

export function words(p: Ping): { title: string; body: string } {
  const ar = p.lang === "ar";
  const name = p.from || (ar ? "شريكك" : "Your partner");
  // Arabic verbs follow the sender: the bride's take the feminine ending.
  const f = p.role === "bride";
  const i = p.info ?? {};
  const title = name;
  const en = (): string => {
    switch (p.kind) {
      case "text": case "photo": case "todo": case "workout":
        return p.body || (p.kind === "photo" ? "Sent a photo" : p.kind === "workout" ? "Finished a workout" : p.kind === "todo" ? "Sent a to-do" : "Sent a message");
      case "sticker": return "Sent a sticker";
      case "voice": return "Sent a voice message";
      case "job_new": return `${i.both ? "For you both" : "For you"}: ${i.job ?? ""}`;
      case "job_done": return `Done: ${i.job ?? ""}`;
      case "react": return "Reacted to your post";
      case "sealed": return i.kind === "question" ? "Answered today's question. Yours opens both." : `Hid ${EN_SLOT[i.slot ?? ""] ?? "a meal"} from you. Yours opens both.`;
      case "opened": return i.kind === "question" ? "Both answers are open" : `Both plates are open: ${EN_SLOT[i.slot ?? ""] ?? "a meal"}`;
      case "duel_ask": return `Wants a ${EN_METRIC[i.metric ?? ""] ?? ""} duel this week`;
      case "duel_on": return "Accepted your duel";
      case "duel_over": return "The duel is over. See who won.";
      case "goal_new": return "Added a goal for you two";
      case "goal_done": return "You two reached a goal";
      case "game_new": return `Started ${EN_GAME[i.game ?? ""] ?? "a game"}`;
      case "game_move": return `Your move in ${EN_GAME[i.game ?? ""] ?? "the game"}`;
      case "game_over": return i.you ? `You won ${EN_GAME[i.game ?? ""] ?? "the game"}` : `${EN_GAME[i.game ?? ""] ?? "The game"} is over`;
      case "joined": return "Joined you in life";
      default: return "Something new for you two";
    }
  };
  const arabic = (): string => {
    const g = AR_GAME[i.game ?? ""] ?? "اللعبة";
    switch (p.kind) {
      case "text": case "photo": case "todo": case "workout":
        return p.body || (p.kind === "photo" ? (f ? "أرسلت صورة" : "أرسل صورة") : p.kind === "workout" ? (f ? "أنهت تمرينًا" : "أنهى تمرينًا") : p.kind === "todo" ? (f ? "أرسلت مهمة" : "أرسل مهمة") : f ? "أرسلت رسالة" : "أرسل رسالة");
      case "voice": return f ? "أرسلت رسالة صوتية" : "أرسل رسالة صوتية";
      case "job_new": return `${i.both ? "مهمة لكما" : "مهمة لك"}: ${i.job ?? ""}`;
      case "job_done": return `${f ? "أنجزت" : "أنجز"}: ${i.job ?? ""}`;
      case "sticker": return f ? "أرسلت ملصقًا" : "أرسل ملصقًا";
      case "react": return f ? "تفاعلت مع منشورك" : "تفاعل مع منشورك";
      case "sealed": return i.kind === "question"
        ? (f ? "أجابت عن سؤال اليوم. إجابتك تفتح الاثنتين." : "أجاب عن سؤال اليوم. إجابتك تفتح الاثنتين.")
        : `${f ? "أخفت" : "أخفى"} عنك ${AR_SLOT[i.slot ?? ""] ?? "وجبة"}. صورتك تكشف الاثنتين.`;
      case "opened": return i.kind === "question" ? "انكشفت الإجابتان" : `انكشف الطبقان: ${AR_SLOT[i.slot ?? ""] ?? "وجبة"}`;
      case "duel_ask": return `${f ? "تتحدّاك" : "يتحدّاك"} هذا الأسبوع في ${AR_METRIC[i.metric ?? ""] ?? ""}`;
      case "duel_on": return f ? "قبلت التحدي" : "قبل التحدي";
      case "duel_over": return "انتهى التحدي. من الفائز؟";
      case "goal_new": return f ? "أضافت هدفًا لكما" : "أضاف هدفًا لكما";
      case "goal_done": return "بلغتما هدفًا معًا";
      case "game_new": return `${f ? "بدأت" : "بدأ"} ${g}`;
      case "game_move": return `حان دورك في ${g}`;
      case "game_over": return i.you ? `فزت في ${g}` : `انتهت ${g}`;
      case "joined": return f ? "انضمّت إليك في life" : "انضمّ إليك في life";
      default: return "جديد يخصّكما";
    }
  };
  return { title, body: ar ? arabic() : en() };
}

/** Where a tap on the push lands in the app. */
export function place(kind: string, ref: string | null, game?: string): string {
  if (kind.startsWith("game")) return `/?go=game${game ? `&g=${game}` : ""}`;
  if (kind === "sealed" || kind === "opened") return `/?go=reveal${ref ? `&r=${ref}` : ""}`;
  if (kind.startsWith("duel")) return "/?go=duel";
  if (kind.startsWith("goal")) return "/?go=goal";
  if (kind.startsWith("job")) return "/?go=jobs";
  return "/?go=chat";
}
