import { describe, expect, it } from "vitest";
import { composerCounterText } from "@/components/us/Chat";
import { canReplayGame, initialReplayStep, REPLAYABLE_KINDS } from "@/lib/duo/arcade";
import { carryMeasureValue, carryVitalValue, VITAL_DEFAULTS } from "@/lib/measures";

describe("Waves 28-31 helpers", () => {
  it("formats chat composer character counter only at or above threshold", () => {
    expect(composerCounterText(0)).toBeNull();
    expect(composerCounterText(1599)).toBeNull();
    expect(composerCounterText(1600)).toBe("1600/2000");
    expect(composerCounterText(2000)).toBe("2000/2000");
    expect(composerCounterText(80, 100, 80)).toBe("80/100");
    expect(composerCounterText(79, 100, 80)).toBeNull();
  });

  it("gates arcade replay to supported games with played moves", () => {
    for (const kind of REPLAYABLE_KINDS) {
      expect(canReplayGame(kind, 0)).toBe(false);
      expect(canReplayGame(kind, 1)).toBe(true);
    }
    expect(canReplayGame("tug", 10)).toBe(false);
    expect(canReplayGame("meld", 5)).toBe(false);
    expect(initialReplayStep("dots")).toBe(1);
    expect(initialReplayStep("four")).toBe(0);
    expect(initialReplayStep("pairs")).toBe(0);
    expect(initialReplayStep("flip")).toBe(0);
  });

  it("carries forward chronologically latest measure strictly before day", () => {
    const logs = [
      { day: "2026-12-20", data: { chest: 102, arm: Number.NaN } },
      { day: "2026-12-25", data: { chest: 104 } },
      { day: "2026-12-10", data: { chest: 99, arm: 34 } },
      { day: "2026-12-28", data: { chest: 110 } },
    ];
    expect(carryMeasureValue(logs, "2026-12-26", "chest", 100)).toBe(104);
    expect(carryMeasureValue(logs, "2026-12-25", "chest", 100)).toBe(102);
    expect(carryMeasureValue(logs, "2026-12-26", "arm", 32)).toBe(34);
    expect(carryMeasureValue(logs, "2026-12-05", "chest", 100)).toBe(100);
    expect(carryMeasureValue(logs, "2026-12-28", "neck", 38)).toBe(38);
  });

  it("carries forward chronologically latest vital strictly before day with defaults", () => {
    const logs = [
      { day: "2026-12-18", data: { bf: 18.5, rhr: 58 } },
      { day: "2026-12-22", data: { bf: 17.8, spo2: Number.POSITIVE_INFINITY } },
      { day: "2026-12-29", data: { rhr: 72 } },
      { day: "2026-12-12", data: { spo2: 99, sys: 116, dia: 74 } },
    ];
    expect(carryVitalValue(logs, "2026-12-29", "bf")).toBe(17.8);
    expect(carryVitalValue(logs, "2026-12-29", "rhr")).toBe(58);
    expect(carryVitalValue(logs, "2026-12-29", "spo2")).toBe(99);
    expect(carryVitalValue(logs, "2026-12-29", "sys")).toBe(116);
    expect(carryVitalValue(logs, "2026-12-29", "dia")).toBe(74);
    expect(carryVitalValue([], "2026-12-29", "bf")).toBe(VITAL_DEFAULTS.bf);
    expect(carryVitalValue(logs, "2026-12-10", "rhr")).toBe(VITAL_DEFAULTS.rhr);
  });
});
