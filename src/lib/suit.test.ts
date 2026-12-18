import { describe, expect, it } from "vitest";
import { fittingsOf, suitCheck, suitStatus } from "./suit";

const w = (day: string, weightKg: number) => ({ day, weightKg });

describe("suit fitting", () => {
  it("counts down to the fitting", () => {
    expect(suitStatus("2027-03-01", "2027-02-20", [])).toEqual({ phase: "before", inDays: 9 });
  });
  it("compares today's weight with the fitting", () => {
    const log = [w("2027-02-27", 90), w("2027-03-05", 91.2), w("2027-03-10", 87.6)];
    expect(suitStatus("2027-03-01", "2027-03-10", log)).toMatchObject({ phase: "after", atKg: 90, nowKg: 87.6, delta: -2.4, ok: false });
    expect(suitStatus("2027-03-01", "2027-03-06", log.slice(0, 2))).toMatchObject({ delta: 1.2, ok: true });
  });
  it("uses a weight just after the fitting when none came before", () => {
    expect(suitStatus("2027-03-01", "2027-03-02", [w("2027-03-02", 88)])).toMatchObject({ atKg: 88, delta: 0, ok: true });
    expect(suitStatus("2027-03-01", "2027-03-02", [])).toMatchObject({ atKg: null, delta: null, ok: true });
  });
});

describe("suit fittings", () => {
  const rows = [
    { id: "a", day: "2027-03-01", data: { chest: 104, waist: 92 } },
    { id: "b", day: "2027-03-20", data: {} },
    { id: "x", day: "2027-03-05", data: {}, deleted: true },
  ];
  it("reads fittings oldest first with their measurements", () => {
    const f = fittingsOf(rows);
    expect(f.map((x) => x.id)).toEqual(["a", "b"]);
    expect(f[0]).toMatchObject({ chest: 104, waist: 92 });
    expect(f[1]).toMatchObject({ chest: null, waist: null });
  });
  it("checks the last fitting against where the trend lands on the day", () => {
    const c = suitCheck({
      fittings: fittingsOf(rows),
      today: "2027-03-10",
      wedding: "2027-04-01",
      weights: [w("2027-03-01", 90), w("2027-03-10", 89)],
      perWeek: -0.5,
      projectedKg: 87.4,
      waists: [{ day: "2027-03-09", cm: 89 }],
    });
    expect(c.last?.id).toBe("a");
    expect(c.next?.id).toBe("b");
    expect(c.fit).toMatchObject({ atKg: 90, dayKg: 87.4, delta: -2.6, ok: false, projected: true });
    // 12 days from the next fitting to the day at -0.5 a week.
    expect(c.drift).toEqual({ kg: -0.9, ok: true });
    expect(c.waist).toEqual({ atCm: 92, nowCm: 89, delta: -3 });
  });
  it("uses the latest weight when there's no trend", () => {
    const c = suitCheck({ fittings: fittingsOf(rows), today: "2027-03-02", wedding: "2027-04-01", weights: [w("2027-03-01", 90)], perWeek: null, projectedKg: null });
    expect(c.fit).toMatchObject({ dayKg: 90, delta: 0, ok: true, projected: false });
    expect(c.drift).toBeNull();
  });
});
