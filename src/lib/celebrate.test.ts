import { describe, expect, it } from "vitest";
import { celebrationFor } from "./celebrate";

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
