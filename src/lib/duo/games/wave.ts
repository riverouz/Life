import { seeded, sideOf, type MoveRow, type Setup, type Side } from "./types";

export const WAVE_ROUNDS = 4;
export const WAVE_WIN = 10;

export const WAVE_PAIRS: readonly { en: [string, string]; ar: [string, string] }[] = [
  { en: ["Cold", "Hot"], ar: ["بارد", "حار"] },
  { en: ["Boring", "Exciting"], ar: ["ممل", "حماسي"] },
  { en: ["Cheap", "Luxury"], ar: ["رخيص", "فخم"] },
  { en: ["Quiet", "Loud"], ar: ["هادي", "عالي"] },
  { en: ["Easy", "Hard"], ar: ["سهل", "صعب"] },
  { en: ["Old-school", "Futuristic"], ar: ["كلاسيك", "مستقبلي"] },
  { en: ["Small", "Huge"], ar: ["صغير", "عملاق"] },
  { en: ["Chill", "Chaotic"], ar: ["رايق", "فوضوي"] },
  { en: ["Sweet", "Savory"], ar: ["حلو", "مالح"] },
  { en: ["Safe", "Risky"], ar: ["آمن", "مغامرة"] },
  { en: ["Underrated", "Overrated"], ar: ["مظلوم", "مبالغ بيه"] },
  { en: ["Indoor", "Outdoor"], ar: ["بالبيت", "طلعة"] },
];

export type WaveRound = {
  pair: { en: [string, string]; ar: [string, string] };
  target: number;
  clueGiver: Side;
  clue: string | null;
  guess: number | null;
  pts: number;
};

export type WaveState = {
  rounds: WaveRound[];
  current: number;
  total: number;
  over: boolean;
  together: boolean;
};

export function wavePoints(target: number, guess: number): number {
  const d = Math.abs(target - guess);
  if (d <= 5) return 4;
  if (d <= 12) return 3;
  if (d <= 22) return 2;
  return 0;
}

export function playWave(setup: Setup, moves: MoveRow[]): WaveState {
  const rng = seeded(setup.seed + 17);
  const pool = [...WAVE_PAIRS];
  const rounds: WaveRound[] = [];
  for (let i = 0; i < WAVE_ROUNDS; i++) {
    const idx = Math.floor(rng() * pool.length);
    const pair = pool.splice(idx, 1)[0] ?? WAVE_PAIRS[i % WAVE_PAIRS.length];
    const target = Math.floor(rng() * 81) + 10; // 10..90 so arcs stay readable
    rounds.push({ pair, target, clueGiver: (i % 2) as Side, clue: null, guess: null, pts: 0 });
  }
  let current = 0;
  for (const m of moves) {
    if (current >= WAVE_ROUNDS) break;
    const r = rounds[current];
    const side = sideOf(setup, m.user_id);
    if (r.clue === null && side === r.clueGiver && typeof m.move.clue === "string" && m.move.clue.trim()) {
      r.clue = m.move.clue.trim().slice(0, 60);
    } else if (r.clue !== null && r.guess === null && side !== r.clueGiver && typeof m.move.guess === "number") {
      r.guess = Math.max(0, Math.min(100, Math.round(m.move.guess)));
      r.pts = wavePoints(r.target, r.guess);
      current++;
    }
  }
  const total = rounds.reduce((a, r) => a + r.pts, 0);
  const over = current >= WAVE_ROUNDS;
  return { rounds, current: Math.min(current, WAVE_ROUNDS - 1), total, over, together: over && total >= WAVE_WIN };
}
