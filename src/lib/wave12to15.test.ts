import { afterEach, describe, expect, it } from "vitest";
import { findingDeltaLabel } from "@/components/us/health/Together";
import { latestMeasureLog } from "./measures";
import { addRest, restView, startRest, stopRest } from "./restTimer";

afterEach(() => {
  stopRest();
});

describe("Waves 12–15 helpers", () => {
  it("formats signed correlation delta badges across stat types", () => {
    expect(findingDeltaLabel({ of: "sleep", withAvg: 7.8, without: 7.0 })).toBe("+0.8h");
    expect(findingDeltaLabel({ of: "habits", withAvg: 82, without: 64 })).toBe("+18%");
    expect(findingDeltaLabel({ of: "heart", withAvg: 58, without: 62 })).toBe("−4 bpm");
    expect(findingDeltaLabel({ of: "mood", withAvg: 4.4, without: 3.5 })).toBe("+0.9");
  });

  it("picks the chronologically latest non-empty measurement log", () => {
    expect(latestMeasureLog([])).toBeNull();
    expect(latestMeasureLog([{ day: "2026-12-01", data: {} }])).toBeNull();
    const got = latestMeasureLog([
      { day: "2026-10-01", data: { chest: 96 } },
      { day: "2026-12-20", data: { arm: 35 } },
      { day: "2026-11-05", data: { neck: 38 } },
      { day: "2026-12-25", data: {} },
    ]);
    expect(got?.day).toBe("2026-12-20");
  });

  it("supports positive extension, negative trim, and instant finish on restTimer", () => {
    startRest(90);
    const base = restView();
    expect(base).not.toBeNull();
    expect(base!.left).toBeGreaterThanOrEqual(89);

    addRest(30);
    const extended = restView();
    expect(extended!.left).toBeGreaterThanOrEqual(119);
    expect(extended!.progress).toBeGreaterThanOrEqual(0);
    expect(extended!.progress).toBeLessThanOrEqual(1);

    addRest(-15);
    const trimmed = restView();
    expect(trimmed!.left).toBeGreaterThanOrEqual(103);
    expect(trimmed!.left).toBeLessThanOrEqual(106);
    expect(trimmed!.progress).toBeGreaterThanOrEqual(0);
    expect(trimmed!.progress).toBeLessThanOrEqual(1);

    addRest(-999);
    const finished = restView();
    expect(finished).not.toBeNull();
    expect(finished!.left).toBe(0);
    expect(finished!.progress).toBe(1);
  });
});
