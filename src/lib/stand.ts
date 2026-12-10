/** True when a desk break is due. The first sighting (no last ping) is not a ping. */
export function standDue(lastAt: number, now: number, everyMin: number): boolean {
  if (!(everyMin > 0) || !(lastAt > 0)) return false;
  return now - lastAt >= everyMin * 60_000;
}

export const STAND_CHOICES = [0, 45, 60, 90] as const;

export function standMinutes(value: number): (typeof STAND_CHOICES)[number] {
  return (STAND_CHOICES as readonly number[]).includes(value) ? (value as (typeof STAND_CHOICES)[number]) : 0;
}
