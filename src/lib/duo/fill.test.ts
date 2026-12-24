import { describe, expect, it } from "vitest";
import { toFill } from "./fill";

describe("a goal that fills from the watch", () => {
  const walk = { title: "goal.walk", unit: "unit.km" };
  it("adds up the kilometres, measured or from steps, and leaves out what's in already", () => {
    expect(toFill(walk, [{ km: 4.3, steps: 9000 }, { steps: 8000 }], 0)).toBe(10);
    expect(toFill(walk, [{ km: 4.3 }, { steps: 8000 }], 7)).toBe(3);
    expect(toFill(walk, [{ km: 4.3 }], 9)).toBe(0);
    expect(toFill(walk, [], 0)).toBe(0);
  });
  it("knows a goal in steps in both languages, and days of training", () => {
    expect(toFill({ title: "نمشي معًا", unit: "خطوة" }, [{ steps: 6240 }, { steps: 1000 }], 240)).toBe(7000);
    expect(toFill({ title: "Us", unit: "Steps" }, [{ steps: 250_000 }], 0)).toBe(100_000);
    expect(toFill({ title: "goal.train", unit: "unit.workout" }, [{ trained: true }, { steps: 4 }, { trained: true }], 1)).toBe(1);
  });
  it("has nothing to say about dinners, pages or anything else", () => {
    expect(toFill({ title: "goal.read", unit: "unit.page" }, [{ steps: 9000, km: 7, trained: true }], 0)).toBe(0);
    expect(toFill({ title: "Save", unit: null }, [{ steps: 9000 }], 0)).toBe(0);
  });
});
