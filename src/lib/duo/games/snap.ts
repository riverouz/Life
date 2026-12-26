import { seeded, sideOf, type MoveRow, type Setup } from "./types";

export const SNAP_ROUNDS = 3;
export const SNAP_PROMPTS: readonly { en: string; ar: string }[] = [
  { en: "Something yellow", ar: "شي لونه أصفر" },
  { en: "Your favorite mug", ar: "أحلى كوب عندك" },
  { en: "A cozy corner", ar: "زاوية دافية يمك" },
  { en: "The sky right now", ar: "السما هسه" },
  { en: "Something you're drinking", ar: "شنو تشرب هسه" },
  { en: "Something tiny & cute", ar: "شي صغير ولطيف" },
  { en: "Your desk or view", ar: "إطلالتك أو مكتبك" },
  { en: "Something soft", ar: "شي ناعم" },
  { en: "A book or screen", ar: "كتاب أو شاشة يمك" },
  { en: "Something green", ar: "شي لونه أخضر" },
  { en: "Your snack", ar: "سناكك الحالي" },
  { en: "A warm light", ar: "إضاءة حلوة" },
];

export type SnapEntry = { note: string; emoji?: string };
export type SnapRound = { prompt: { en: string; ar: string }; entries: [SnapEntry | null, SnapEntry | null] };
export type SnapState = {
  rounds: SnapRound[];
  current: number;
  over: boolean;
  together: boolean;
};

export function playSnap(setup: Setup, moves: MoveRow[]): SnapState {
  const rng = seeded(setup.seed + 53);
  const pool = [...SNAP_PROMPTS];
  const rounds: SnapRound[] = [];
  for (let i = 0; i < SNAP_ROUNDS; i++) {
    const idx = Math.floor(rng() * pool.length);
    rounds.push({ prompt: pool.splice(idx, 1)[0] ?? SNAP_PROMPTS[i], entries: [null, null] });
  }
  let current = 0;
  for (const m of moves) {
    if (current >= SNAP_ROUNDS) break;
    const side = sideOf(setup, m.user_id);
    if (side === null || typeof m.move.note !== "string") continue;
    const r = rounds[current];
    if (r.entries[side] === null && m.move.note.trim()) {
      r.entries[side] = { note: m.move.note.trim().slice(0, 120), emoji: typeof m.move.emoji === "string" ? m.move.emoji : undefined };
      if (r.entries[0] && r.entries[1]) current++;
    }
  }
  const over = current >= SNAP_ROUNDS;
  return { rounds, current: Math.min(current, SNAP_ROUNDS - 1), over, together: over };
}
