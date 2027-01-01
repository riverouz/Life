/** About 35 ml of water per kg a day, kept between 2 and 4.5 litres. */
export function suggestedLitres(kg: number): number | null {
  if (!Number.isFinite(kg) || kg < 30 || kg > 300) return null;
  return Math.min(4.5, Math.max(2, Math.round((kg * 35) / 100) / 10));
}

/** How many glasses or bottles make that many litres. */
export function unitsFor(litres: number, unitMl: number): number {
  if (!Number.isFinite(litres) || !(litres > 0) || !Number.isFinite(unitMl) || !(unitMl > 0)) return 8;
  return Math.min(40, Math.max(1, Math.round((litres * 1000) / unitMl)));
}

/**
 * How many units behind an even pace the day is: the goal spread from 8 AM to 8 PM.
 * 0 unless two or more behind, so one slow hour doesn't nag.
 */
export function waterBehind(count: number, goal: number, hour: number): number {
  // After 9 PM, catching up means a night of bathroom trips, so say nothing.
  if (!Number.isFinite(count) || !Number.isFinite(goal) || !Number.isFinite(hour) || !(goal > 0) || hour >= 21) return 0;
  const share = Math.min(1, Math.max(0, (hour - 8) / 12));
  const behind = Math.floor(goal * share) - count;
  return behind >= 2 ? behind : 0;
}
