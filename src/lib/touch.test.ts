import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SOUNDS } from "./clicks";
import { PATTERNS, setHapticsQuiet, vibrate, type Haptic } from "./haptics";
import { lets } from "./pull";
import { spotOf, wayTo } from "./tabs";
import { depth } from "./touch";
import { FAR, give } from "./useSwipe";

const KINDS = Object.keys(PATTERNS) as Haptic[];
const total = (p: number | number[]) => [p].flat().reduce((a, b) => a + b, 0);

describe("how a touch feels", () => {
  let now = 0;
  const buzz = vi.fn(() => true);
  beforeEach(() => {
    now += 10_000;
    vi.spyOn(performance, "now").mockImplementation(() => now);
    vi.stubGlobal("navigator", { vibrate: buzz });
    buzz.mockClear();
  });
  afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); setHapticsQuiet(false); });

  it("a tap is a click, never the 50 ms buzz of the stock plugin", () => {
    for (const k of ["tick", "tap", "off", "edge", "confirm"] as const) expect(total(PATTERNS[k])).toBeLessThan(25);
  });
  it("a small one doesn't cut off a bigger one, and a bigger one does take over", () => {
    vibrate("done"); vibrate("tick");
    expect(buzz).toHaveBeenCalledTimes(1);
    vibrate("done");
    now += 200;
    vibrate("tick");
    expect(buzz).toHaveBeenLastCalledWith(PATTERNS.tick);
  });
  it("quiet mode is quiet", () => {
    setHapticsQuiet(true);
    vibrate("done");
    expect(buzz).not.toHaveBeenCalled();
  });
  it("in the app it's the phone's own effect, and an older build still gets the short pulse", async () => {
    const play = vi.fn(async () => {}), impact = vi.fn(async () => {});
    const shell = (names: string[]) => vi.stubGlobal("window", { Capacitor: { isNativePlatform: () => true, isPluginAvailable: (n: string) => names.includes(n), Plugins: { LifeFeel: { play }, Haptics: { impact } } } });
    shell(["LifeFeel", "Haptics"]);
    vibrate("on");
    expect(play).toHaveBeenCalledWith({ kind: "on" });
    expect(buzz).not.toHaveBeenCalled();
    now += 200;
    shell(["Haptics"]);
    vibrate("tap");
    expect(buzz).toHaveBeenCalledWith(PATTERNS.tap);
    expect(impact).not.toHaveBeenCalled();
    now += 200;
    buzz.mockReturnValueOnce(false);
    vibrate("tap");
    expect(impact).toHaveBeenCalledTimes(1);
  });
  it("the Android side and the sounds know every kind", () => {
    const java = readFileSync("android/app/src/main/java/app/lifehabits/FeelPlugin.java", "utf8");
    const fine = java.slice(java.indexOf("private VibrationEffect fine"));
    for (const k of KINDS) {
      expect(SOUNDS[k].length).toBeGreaterThan(0);
      if (k !== "tap") expect(fine).toContain(`case "${k}"`);
    }
  });
});

describe("how far things move", () => {
  it("a press is about as deep on a small button as on a wide card", () => {
    const px = (w: number, h: number) => (1 - depth(w, h)) * Math.max(w, h);
    expect(px(345, 160)).toBeCloseTo(7, 0);
    expect(px(110, 44)).toBeCloseTo(7, 0);
    expect(depth(24, 24)).toBeGreaterThanOrEqual(0.87);
    expect(depth(4000, 10)).toBeLessThanOrEqual(0.98);
  });
  it("a panel goes when it's pulled far or thrown, and not when it's brought back", () => {
    expect(lets(200, 0, 400)).toBe(true);
    expect(lets(40, 0.9, 400)).toBe(true);
    expect(lets(40, 0.1, 400)).toBe(false);
    expect(lets(200, -0.6, 400)).toBe(false);
    expect(lets(5, 2, 400)).toBe(false);
  });
  it("a message gives way less and less, and can be pushed far enough", () => {
    expect(give(-20)).toBe(0);
    expect(give(20)).toBeLessThan(20);
    expect(give(110)).toBeGreaterThan(FAR);
    expect(give(9999)).toBeLessThan(90);
  });
  it("pages come in from the side of their tab", () => {
    expect(wayTo("/", "/chat")).toBe("on");
    expect(wayTo("/play", "/")).toBe("back");
    expect(wayTo("/me", "/settings")).toBe("on");
    expect(wayTo("/plan", "/me")).toBe("back");
    expect(wayTo("/", "/")).toBeNull();
    expect(spotOf("/settings")).toBe(spotOf("/me"));
  });
});
