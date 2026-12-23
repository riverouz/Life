import { describe, expect, it } from "vitest";
import { quietMoment } from "./updates";

const now = { hidden: false, between: false, untouched: false, layers: 0, typing: false, idleMs: 60_000, unsent: 0 };
describe("when an update may take over", () => {
  it("does while Life is out of sight or left alone", () => {
    expect(quietMoment(now)).toBe(true);
    expect(quietMoment({ ...now, hidden: true, layers: 2, idleMs: 0 })).toBe(true);
  });
  it("does between two pages and right after opening", () => {
    expect(quietMoment({ ...now, idleMs: 0, between: true })).toBe(true);
    expect(quietMoment({ ...now, idleMs: 0, untouched: true })).toBe(true);
  });
  it("waits while something is open, being typed, just touched or a photo isn't sent", () => {
    expect(quietMoment({ ...now, layers: 1 })).toBe(false);
    expect(quietMoment({ ...now, typing: true })).toBe(false);
    expect(quietMoment({ ...now, idleMs: 3000 })).toBe(false);
    expect(quietMoment({ ...now, hidden: true, unsent: 1 })).toBe(false);
  });
});
