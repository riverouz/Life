import { describe, expect, it } from "vitest";
import { clock, fillBrown, fillPink, fillWhite } from "./sounds";

describe("calm sounds", () => {
  it("noise stays inside the speaker's range", () => {
    for (const fill of [fillBrown, fillPink, fillWhite]) {
      const out = new Float32Array(48000);
      fill(out);
      expect(Math.max(...out)).toBeLessThanOrEqual(1);
      expect(Math.min(...out)).toBeGreaterThanOrEqual(-1);
      expect(out.some((v) => v !== 0)).toBe(true);
    }
  });
  it("brown noise is smooth: neighbours stay close", () => {
    const out = new Float32Array(10000);
    fillBrown(out);
    let jump = 0;
    for (let i = 1; i < out.length; i++) jump = Math.max(jump, Math.abs(out[i] - out[i - 1]));
    expect(jump).toBeLessThan(0.1);
  });
  it("shows the timer as minutes and seconds", () => {
    expect(clock(30 * 60_000)).toBe("30:00");
    expect(clock(65_000)).toBe("1:05");
    expect(clock(-5)).toBe("0:00");
  });
});
