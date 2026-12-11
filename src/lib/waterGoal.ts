/** About 35 ml of water per kg a day, kept between 2 and 4.5 litres. */
export function suggestedLitres(kg: number): number | null {
  if (!Number.isFinite(kg) || kg < 30 || kg > 300) return null;
  return Math.min(4.5, Math.max(2, Math.round((kg * 35) / 100) / 10));
}

/** How many glasses or bottles make that many litres. */
export function unitsFor(litres: number, unitMl: number): number {
  if (!(unitMl > 0)) return 8;
  return Math.min(40, Math.max(1, Math.round((litres * 1000) / unitMl)));
}
