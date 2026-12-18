import { describe, expect, it } from "vitest";
import { addDays, type Day } from "./dates";
import type { Imported } from "./health";
import { readiness, restingBaseline, whatsWorking } from "./working";

const today: Day = "2026-12-18";
const back = (n: number) => addDays(today, -n);

describe("whatsWorking", () => {
  it("finds better moods after full nights once both sides have days", () => {
    const sleep = new Map<Day, number>();
    const moods = new Map<Day, number>();
    for (let i = 0; i < 10; i++) {
      sleep.set(back(i), i % 2 ? 7.5 : 5.5);
      moods.set(back(i), i % 2 ? 4 : 3);
    }
    const f = whatsWorking({ sleep, moods, watch: new Map(), today });
    expect(f[0].id).toBe("sleepMood");
    expect(f[0].withAvg).toBe(4);
    expect(f[0].withoutAvg).toBe(3);
  });

  it("stays quiet with too few days or no real gap", () => {
    const sleep = new Map<Day, number>([[back(0), 8], [back(1), 5], [back(2), 8]]);
    const moods = new Map<Day, number>([[back(0), 5], [back(1), 2], [back(2), 5]]);
    expect(whatsWorking({ sleep, moods, watch: new Map(), today })).toEqual([]);
    const flatS = new Map<Day, number>();
    const flatM = new Map<Day, number>();
    for (let i = 0; i < 10; i++) {
      flatS.set(back(i), i % 2 ? 8 : 5);
      flatM.set(back(i), 4);
    }
    expect(whatsWorking({ sleep: flatS, moods: flatM, watch: new Map(), today })).toEqual([]);
  });

  it("links walking days to the night after", () => {
    const sleep = new Map<Day, number>();
    const watch = new Map<Day, Imported>();
    for (let i = 1; i < 12; i++) {
      const walked = i % 2 === 0;
      watch.set(back(i), { steps: walked ? 9000 : 3000 });
      sleep.set(back(i - 1), walked ? 7.6 : 6.6);
    }
    const f = whatsWorking({ sleep, moods: new Map(), watch, today });
    expect(f.map((x) => x.id)).toEqual(["stepsSleep"]);
    expect(f[0].withAvg - f[0].withoutAvg).toBeCloseTo(1);
  });
});

describe("restingBaseline", () => {
  it("is the median of the two weeks before today", () => {
    const w = new Map<Day, Imported>([0, 1, 2, 3, 4, 5].map((i) => [back(i), { resting: 60 + i }]));
    expect(restingBaseline(w, today)).toBe(63);
    expect(restingBaseline(new Map([[back(1), { resting: 60 }]]), today)).toBeNull();
  });
});

describe("readiness", () => {
  const habitsOn = () => 0.5;
  it("needs two parts", () => {
    expect(readiness({ today, sleep: new Map(), watch: new Map(), habitsOn: () => null, weight: null })).toBeNull();
  });

  it("weighs sleep, movement, habits and weight pace into 0..100 and names the biggest lift", () => {
    const sleep = new Map<Day, number>(Array.from({ length: 7 }, (_, i) => [back(i), 7.5]));
    const watch = new Map<Day, Imported>(Array.from({ length: 7 }, (_, i) => [back(i + 1), { steps: 7000 }]));
    const r = readiness({
      today,
      sleep,
      watch,
      habitsOn,
      weight: { currentKg: 80, goalKg: 75, projectedKg: 75, goalOn: null, status: "on", reached: false },
    })!;
    // 0.3*1 + 0.25*1 + 0.25*0.5 + 0.2*0.85 = 0.845
    expect(r.score).toBe(85);
    expect(r.lift).toBe("habits");
    expect(r.parts.find((p) => p.id === "weight")?.state).toBe("on");
  });

  it("compares with the week before on the parts both weeks have", () => {
    const sleep = new Map<Day, number>();
    for (let i = 0; i < 14; i++) sleep.set(back(i), i < 7 ? 7.5 : 6);
    const r = readiness({ today, sleep, watch: new Map(), habitsOn, weight: null })!;
    expect(r.change).toBeGreaterThan(0);
  });
});
