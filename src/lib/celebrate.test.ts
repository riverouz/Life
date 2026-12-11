import { describe, expect, it } from "vitest";
import { celebrationFor, kgMilestone } from "./celebrate";

const water = { emoji: "💧", name: "Water" };

describe("celebrationFor", () => {
  it("cheers milestones", () => {
    expect(celebrationFor(water, 7, false, 2)?.text).toBe("Water: A whole week! 🔥");
  });
  it("prefers a milestone over all-done", () => {
    expect(celebrationFor(water, 3, true, 2)?.emoji).toBe("💧");
  });
  it("cheers finishing the list", () => {
    expect(celebrationFor(water, 5, true, 2)?.emoji).toBe("🎉");
  });
  it("stays quiet otherwise, and for a one-habit list", () => {
    expect(celebrationFor(water, 5, false, 2)).toBeNull();
    expect(celebrationFor(water, 5, true, 1)).toBeNull();
  });
});

describe("weigh-in milestones", () => {
  it("cheers every 5 kg down and the goal, only on a new low", () => {
    expect(kgMilestone(105, 101, 99.8, 85)).toEqual({ kind: "five", down: 5 });
    expect(kgMilestone(105, 99.8, 99.5, 85)).toBeNull();
    expect(kgMilestone(105, 96, 94.9, 85)).toEqual({ kind: "five", down: 10 });
    expect(kgMilestone(105, 99, 101, 85)).toBeNull();
    expect(kgMilestone(105, 85.4, 84.9, 85)).toEqual({ kind: "goal" });
    expect(kgMilestone(105, null, 104, null)).toBeNull();
    expect(kgMilestone(105, null, 100, null)).toEqual({ kind: "five", down: 5 });
  });
});
