import { describe, expect, it, vi } from "vitest";
import { keepLast } from "./keepLast";

describe("keepLast", () => {
  it("counts once for the same things, and again for others", () => {
    const sum = vi.fn((a: { n: number }, b: number) => ({ n: a.n + b })), one = { n: 1 };
    const kept = keepLast(sum), first = kept(one, 2);
    expect(kept(one, 2)).toBe(first);
    expect(sum).toHaveBeenCalledTimes(1);
    expect(kept({ n: 1 }, 2)).not.toBe(first);
    expect(kept(one, 3)).toEqual({ n: 4 });
    expect(sum).toHaveBeenCalledTimes(3);
  });
});
