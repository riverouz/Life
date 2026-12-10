import { describe, expect, it } from "vitest";
import { offerUndo, runUndo, undoNow } from "./undo";
import { standDue } from "./stand";

describe("undo", () => {
  it("runs the last log once", async () => {
    let n = 0;
    offerUndo("Ticked the walk", async () => {
      n += 1;
    });
    expect(undoNow()?.label).toBe("Ticked the walk");
    await runUndo();
    expect(n).toBe(1);
    expect(undoNow()).toBeNull();
    await runUndo();
    expect(n).toBe(1);
  });
});

describe("standDue", () => {
  it("waits out the gap and ignores a first look", () => {
    expect(standDue(0, 1_000, 45)).toBe(false);
    expect(standDue(0, 1_000, 0)).toBe(false);
    const start = 1_000_000;
    expect(standDue(start, start + 44 * 60_000, 45)).toBe(false);
    expect(standDue(start, start + 45 * 60_000, 45)).toBe(true);
  });
});
