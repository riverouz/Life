// What a push says. It names what happened and never what is still sealed.
export type Ping = {
  kind: string;
  info?: { kind?: string; slot?: string; metric?: string; game?: string; face?: string; you?: boolean | string; job?: string; both?: boolean; note?: boolean; what?: string; id?: string; title?: string; same?: boolean; clock?: string };
  lang?: string;
  from?: string | null;
  role?: string | null;
  body?: string | null;
};

const EN_SLOT: Record<string, string> = { breakfast: "breakfast", lunch: "lunch", dinner: "dinner", snack: "a snack" };
const AR_SLOT: Record<string, string> = { breakfast: "الفطور", lunch: "الغداء", dinner: "العشاء", snack: "وجبة خفيفة" };
const EN_GAME: Record<string, string> = { four: "Four in a row", dots: "Dots and boxes", pairs: "Pairs", draw: "Draw and guess", meld: "Same word", tug: "Tug of war", know: "Who knows who", lines: "Say it for me" };
const AR_GAME: Record<string, string> = { four: "أربعة على خط", dots: "النقاط والمربعات", pairs: "الأزواج", draw: "ارسم وخمّن", meld: "الكلمة نفسها", tug: "شدّ الحبل", know: "من يعرف الآخر؟", lines: "على لساني" };
const EN_METRIC: Record<string, string> = { steps: "steps", sleep: "sleep", water: "water" };
const AR_METRIC: Record<string, string> = { steps: "الخطوات", sleep: "النوم", water: "الماء" };

export function words(p: Ping): { title: string; body: string } {
  const ar = p.lang === "ar";
  const name = p.from || (ar ? "شريكك" : "Your partner");
  // Arabic verbs follow the sender: the bride's take the feminine ending.
  const f = p.role === "bride";
  const i = p.info ?? {};
  // What only waits is said by the app itself, never as if the other one had written it.
  const title = p.kind === "nudge" ? "Life" : p.kind === "day_next" ? `💍 ${i.clock ?? ""}`.trim() : name;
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
      case "game_move": if (i.game === "lines") return "Put words in your mouth. Your turn to do the same."; return `Your move in ${EN_GAME[i.game ?? ""] ?? "the game"}`;
      case "game_over": if (i.game === "lines") return "Your story is ready to read"; return i.you ? `You won ${EN_GAME[i.game ?? ""] ?? "the game"}` : `${EN_GAME[i.game ?? ""] ?? "The game"} is over`;
      case "night": return i.note ? "Good night. A note is waiting for your morning." : "Says good night";
      case "night_read": return "Read your good night note";
      case "cake_in": return `Baked a cake. The loser takes: ${i.job ?? "the job"}`;
      case "cake_over": return i.you === "won" ? `You won. ${name} takes: ${i.job ?? "the job"}` : i.you === "lost" ? `It's yours now: ${i.job ?? "the job"}` : `A draw, so it's for you both: ${i.job ?? "the job"}`;
      case "dress": return "Changed your outfit. Better look in the mirror.";
      case "vote_new": return `Asks you: ${i.title ?? ""}`;
      case "vote_in": return `Has picked: ${i.title ?? ""}. Your pick opens both.`;
      case "vote_over": return i.same ? `You both picked the same: ${i.title ?? ""}` : `Two different picks: ${i.title ?? ""}. Time to talk.`;
      case "day_next": return `Soon: ${i.title ?? "the next step"}`;
      case "poke": return `Your turn in ${EN_GAME[i.game ?? ""] ?? "the game"}. No hurry. Well, a little.`;
      case "nudge": return i.what === "plate" ? `A covered plate is getting cold: ${EN_SLOT[i.slot ?? ""] ?? "a meal"}. We're looking at it.` : i.what === "cake" ? "Your cake is still not baked. The other one is." : `Your turn in ${EN_GAME[i.game ?? ""] ?? "the game"} has been waiting a while`;
      case "habit_ask": return `Asks you to keep a habit together: ${i.title ?? ""}`;
      case "habit_yes": return `Said yes. It's for you both now: ${i.title ?? ""}`;
      case "habit_half": return `Did one half: ${i.title ?? ""}. The other half is yours.`;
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
      case "game_move": if (i.game === "lines") return f ? "كتبت كلامًا على لسانك. الدور عليك." : "كتب كلامًا على لسانك. الدور عليك."; return `حان دورك في ${g}`;
      case "game_over": if (i.game === "lines") return "قصتكما جاهزة للقراءة"; return i.you ? `فزت في ${g}` : `انتهت ${g}`;
      case "night": return i.note ? (f ? "تصبح على خير. تركت لك رسالة للصباح." : "تصبحين على خير. ترك لك رسالة للصباح.") : f ? "تتمنى لك ليلة سعيدة" : "يتمنى لك ليلة سعيدة";
      case "night_read": return f ? "قرأت رسالتك الليلية" : "قرأ رسالتك الليلية";
      case "cake_in": return `${f ? "أعدّت كعكتها" : "أعدّ كعكته"}. الخاسر يتولى: ${i.job ?? "المهمة"}`;
      case "cake_over": return i.you === "won" ? `فزت. المهمة على ${name}: ${i.job ?? ""}` : i.you === "lost" ? `المهمة عليك الآن: ${i.job ?? ""}` : `تعادل، فالمهمة لكما معًا: ${i.job ?? ""}`;
      case "dress": return `${f ? "غيّرت" : "غيّر"} ملابسك. ألقِ نظرة في المرآة.`;
      case "vote_new": return `${f ? "تسألك" : "يسألك"}: ${i.title ?? ""}`;
      case "vote_in": return `${f ? "اختارت" : "اختار"}: ${i.title ?? ""}. اختيارك يكشف الاثنين.`;
      case "vote_over": return i.same ? `اخترتما الشيء نفسه: ${i.title ?? ""}` : `اختلفتما: ${i.title ?? ""}. حان وقت النقاش.`;
      case "day_next": return `بعد قليل: ${i.title ?? "الخطوة التالية"}`;
      case "poke": return `ما زال دورك في ${g}. لا داعي للعجلة. أو ربما قليلًا.`;
      case "nudge": return i.what === "plate" ? `طبق مغطى يبرد: ${AR_SLOT[i.slot ?? ""] ?? "وجبة"}. ونحن ننظر إليه.` : i.what === "cake" ? "كعكتك لم تُخبز بعد، والأخرى جاهزة" : `دورك في ${g} ينتظر منذ مدة`;
      case "habit_ask": return `${f ? "تدعوك" : "يدعوك"} إلى عادة مشتركة: ${i.title ?? ""}`;
      case "habit_yes": return `${f ? "وافقت" : "وافق"} على العادة المشتركة: ${i.title ?? ""}`;
      case "habit_half": return `${f ? "أنجزت نصفها" : "أنجز نصفه"}: ${i.title ?? ""}. النصف الآخر لك.`;
      case "joined": return f ? "انضمّت إليك في life" : "انضمّ إليك في life";
      default: return "جديد يخصّكما";
    }
  };
  return { title, body: ar ? arabic() : en() };
}

/** Where a tap on the push lands in the app. */
export function place(kind: string, ref: string | null, game?: string, info: Ping["info"] = {}): string {
  const at = (id?: string) => (id && /^[A-Za-z0-9-]{1,40}$/.test(id) ? `&r=${id}` : "");
  if (kind === "poke") return place("game", ref, game);
  if (kind === "night") return "/?go=night";
  if (kind.startsWith("cake")) return at(info.id) ? `/?go=cake${at(info.id)}` : "/?go=jobs";
  if (kind === "nudge") return info.what === "plate" ? place("sealed", ref) : info.what === "cake" ? place("cake", ref, game, info) : place("game", ref, game);
  if (kind.startsWith("game")) return `/?go=game${game ? `&g=${game}` : ""}`;
  if (kind === "sealed" || kind === "opened") return `/?go=reveal${ref ? `&r=${ref}` : ""}`;
  if (kind.startsWith("duel")) return "/?go=duel";
  if (kind.startsWith("goal")) return "/?go=goal";
  if (kind.startsWith("vote")) return `/?go=vote${at(ref ?? undefined)}`;
  if (kind === "dress") return "/?go=wear";
  if (kind === "day_next") return "/?go=day";
  if (kind.startsWith("habit")) return "/?go=habit";
  if (kind.startsWith("job")) return "/?go=jobs";
  return "/?go=chat";
}
