import { localDay, type Day } from "../dates";
import { onlyEmoji } from "./chat";
import { seeded } from "./games/types";
import type { Lang, Post, Tables } from "./types";

/**
 * One small thing a day for the two of them, done once both have done it. It is worked out from what is
 * already there, so nothing has to be ticked and both phones see the same.
 */
type State = Pick<Tables, "posts" | "reveals" | "adds" | "reacts" | "nights">;
type Ctx = { s: State; id: string; seat: 0 | 1; day: Day; posts: Post[] };
export type Mission = { id: string; art: string; go: "chat" | "question" | "plate" | "goal" | "night"; text: readonly [en: string, ar: string, fem?: string]; done: (c: Ctx) => boolean };

const MORNING = /good ?morning|\bmorning\b|صباح|☀|🌅/iu;
const THANKS = /\bthank|\bthx\b|\bgrateful\b|شكر|ممنون|مشكور|🙏/iu;
const sent = (kind: Post["kind"], min = 1) => (c: Ctx) => c.posts.filter((p) => p.kind === kind).length >= min;
const wrote = (test: (body: string) => boolean) => (c: Ctx) => c.posts.some((p) => p.kind === "text" && !!p.body && test(p.body));

export const MISSIONS: readonly Mission[] = [
  { id: "photo", art: "📸", go: "chat", text: ["Send each other a photo of right now", "ليرسل كل منكما صورة من هذه اللحظة"], done: sent("photo") },
  { id: "voice", art: "🎙️", go: "chat", text: ["Send each other a voice note", "ليرسل كل منكما رسالة صوتية"], done: sent("voice") },
  { id: "thanks", art: "🙏", go: "chat", text: ["Say thank you for something small", "ليشكر كل منكما الآخر على شيء صغير"], done: wrote((b) => THANKS.test(b)) },
  { id: "question", art: "💬", go: "question", text: ["Both answer the question of the day", "أجيبا عن سؤال اليوم معًا"], done: ({ s, day, id }) => s.reveals.some((r) => r.kind === "question" && r.day === day && r.done.includes(id)) },
  { id: "emoji", art: "🤪", go: "chat", text: ["Tell your day in emoji only", "احكيا يومكما بالرموز فقط"], done: wrote((b) => onlyEmoji(b) > 0) },
  { id: "plate", art: "🍽️", go: "plate", text: ["Hide a meal under the lid, both of you", "ليخبئ كل منكما وجبة تحت الغطاء"], done: ({ s, day, id }) => s.reveals.some((r) => r.kind === "meal" && r.day === day && r.done.includes(id)) },
  { id: "long", art: "💌", go: "chat", text: ["Write each other three whole lines", "ليكتب كل منكما للآخر ثلاثة أسطر كاملة"], done: wrote((b) => b.length >= 90) },
  { id: "morning", art: "☀️", go: "chat", text: ["Both say good morning", "تبادلا صباح الخير"], done: wrote((b) => MORNING.test(b)) },
  { id: "stickers", art: "😜", go: "chat", text: ["Three stickers each. No words needed", "ثلاثة ملصقات من كل منكما، بلا كلام"], done: sent("sticker", 3) },
  { id: "react", art: "❤️", go: "chat", text: ["React to something from today", "ليتفاعل كل منكما مع رسالة من اليوم"], done: ({ s, day, id }) => s.reacts.some((r) => r.user_id === id && s.posts.some((p) => p.id === r.post_id && p.author !== id && localDay(p.created_at) === day)) },
  { id: "night", art: "🌙", go: "night", text: ["Tell each other good night in here", "تبادلا تصبح على خير من هنا"], done: ({ s, day, seat }) => s.nights.some((n) => n.night === day && n.seat === seat) },
  { id: "link", art: "🎵", go: "chat", text: ["Send each other a song or a link", "ليرسل كل منكما أغنية أو رابطًا"], done: wrote((b) => /https?:\/\/|www\./i.test(b)) },
];

/** The same one on both phones, and none twice until all have had their day. */
export function missionFor(couple: string, day: Day): Mission {
  const parsed = Date.parse(`${day}T00:00:00Z`);
  const n = Number.isFinite(parsed) ? Math.floor(parsed / 86_400_000) : 0;
  const round = Math.floor(n / MISSIONS.length);
  let h = 11;
  for (const c of couple) h = (h * 33 + c.charCodeAt(0)) >>> 0;
  const order = (r: number) => {
    const rnd = seeded((h % 100_000) + r * 131), list = [...MISSIONS];
    for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; }
    return list;
  };
  const list = order(round);
  // The last one of one round never opens the next.
  if (order(round - 1).at(-1)!.id === list[0].id) [list[0], list[1]] = [list[1], list[0]];
  const idx = ((n % MISSIONS.length) + MISSIONS.length) % MISSIONS.length;
  return list[idx];
}
export function missionState(m: Mission, s: State, day: Day, who: { user_id: string; seat: 0 | 1 } | undefined): boolean {
  if (!who) return false;
  return m.done({ s, id: who.user_id, seat: who.seat, day, posts: s.posts.filter((p) => p.author === who.user_id && !p.gone_at && localDay(p.created_at) === day) });
}
export const missionText = (m: Mission, lang: Lang, fem: boolean): string => (lang === "en" ? m.text[0] : (fem && m.text[2]) || m.text[1]);
