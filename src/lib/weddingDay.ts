/** Where the wedding-day plan stands at a given clock time: the step under way and the one after. */
export function planNow<T extends { time: string }>(items: readonly T[], nowHHMM: string): { sorted: T[]; current: number; next: number } {
  const sorted = [...items].sort((a, b) => a.time.localeCompare(b.time));
  let current = -1;
  for (let i = 0; i < sorted.length; i++) if (sorted[i].time <= nowHHMM) current = i;
  const next = current + 1 < sorted.length ? current + 1 : -1;
  return { sorted, current, next };
}
