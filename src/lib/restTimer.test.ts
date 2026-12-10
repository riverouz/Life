import { beforeEach, describe, expect, it } from "vitest";
import { restView, startRest, stopRest } from "./restTimer";

beforeEach(() => stopRest());

describe("restView", () => {
  it("starts empty and fills toward the end", () => {
    startRest(90);
    const fresh = restView();
    expect(fresh?.left).toBe(90);
    expect(fresh?.progress).toBeLessThan(0.01);
  });

  it("goes away when you skip", () => {
    startRest(30);
    stopRest();
    expect(restView()).toBeNull();
  });
});
