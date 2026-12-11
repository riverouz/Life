import { describe, expect, it } from "vitest";
import { trainingPhase } from "./phase";

describe("training phase", () => {
  it("builds, then shapes, then tapers", () => {
    expect(trainingPhase(106)).toEqual({ phase: "build", weeksLeft: 16, weeksInPhase: 8 });
    expect(trainingPhase(56)).toMatchObject({ phase: "shape", weeksInPhase: 6 });
    expect(trainingPhase(14)).toMatchObject({ phase: "taper", weeksInPhase: 2 });
    expect(trainingPhase(0)).toMatchObject({ phase: "taper" });
    expect(trainingPhase(-3).phase).toBe("after");
  });
});
