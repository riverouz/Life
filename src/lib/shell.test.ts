import { describe, expect, it, vi } from "vitest";
import { listen } from "./shell";

describe("listening to the Android app", () => {
  it("works whether the bridge hands back a promise or the handle itself", async () => {
    const remove = vi.fn();
    for (const addListener of [() => ({ remove }), async () => ({ remove })]) (await listen({ addListener }, "quick", () => {})).remove();
    expect(remove).toHaveBeenCalledTimes(2);
  });
});
