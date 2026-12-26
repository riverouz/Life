/** Pure Epley 1RM estimator and greedy barbell plate calculator (20 kg bar). */
export const estimate1RM = (weightKg: number, reps: number): number => {
  if (!(weightKg > 0) || !(reps > 0)) return 0;
  if (reps === 1) return Math.round(weightKg * 10) / 10;
  return Math.round(weightKg * (1 + reps / 30) * 10) / 10;
};

export const PLATES_KG = [25, 20, 15, 10, 5, 2.5, 1.25] as const;

export function platesPerSide(totalKg: number, barKg = 20): { plates: number[]; exact: boolean; actual: number } {
  if (!(totalKg >= barKg)) return { plates: [], exact: totalKg === barKg, actual: barKg };
  let rem = (totalKg - barKg) / 2;
  const plates: number[] = [];
  for (const p of PLATES_KG) {
    while (rem + 1e-6 >= p) {
      plates.push(p);
      rem -= p;
    }
  }
  const actual = barKg + plates.reduce((a, b) => a + b * 2, 0);
  return { plates, exact: Math.abs(actual - totalKg) < 0.01, actual: Math.round(actual * 100) / 100 };
}
