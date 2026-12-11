/** Wedding speech practice: how long the speech reads, and how the practice runs are going. */

export interface Practice {
  day: string;
  secs: number;
}

const ARABIC = /[؀-ۿ]/;

/** Words in the speech (Arabic and English both split on spaces). */
export function wordCount(text: string): number {
  return text.trim() ? text.trim().split(/\s+/).length : 0;
}

/** Seconds the speech takes read aloud at a calm wedding pace. Arabic reads a little slower per word. */
export function readingSeconds(text: string): number {
  const words = wordCount(text);
  if (!words) return 0;
  const wpm = ARABIC.test(text) ? 110 : 130;
  return Math.round((words / wpm) * 60);
}

/** "2:05" style. */
export function clock(secs: number): string {
  const s = Math.max(0, Math.round(secs));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/** A speech between 90 seconds and 4 minutes keeps a wedding hall with you. */
export type Fit = "empty" | "short" | "good" | "long";
export function speechFit(secs: number): Fit {
  if (secs <= 0) return "empty";
  if (secs < 90) return "short";
  if (secs > 240) return "long";
  return "good";
}

/** Practice summary: runs, best (closest to the reading estimate), and how steady the last three were. */
export function practiceSummary(runs: Practice[], target: number) {
  if (!runs.length) return { count: 0, last: 0, best: 0, ready: false };
  const last = runs[runs.length - 1].secs;
  const best = runs.reduce((b, r) => (Math.abs(r.secs - target) < Math.abs(b - target) ? r.secs : b), runs[0].secs);
  const recent = runs.slice(-3);
  const steady = recent.length === 3 && Math.max(...recent.map((r) => r.secs)) - Math.min(...recent.map((r) => r.secs)) <= 20;
  return { count: runs.length, last, best, ready: runs.length >= 5 && steady };
}

/** How the last run's pace compares with a calm reading: rushing is the usual nerves. */
export type Pace = "fast" | "good" | "slow";
export function paceOf(secs: number, estimate: number): Pace | null {
  if (secs <= 0 || estimate <= 0) return null;
  const r = secs / estimate;
  if (r < 0.8) return "fast";
  if (r > 1.4) return "slow";
  return "good";
}
