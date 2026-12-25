import { describe, expect, it } from "vitest";
import { IDEAS, voteIdeas } from "./voteIdeas";

describe("votes that need no typing", () => {
  it("fits what a vote may hold, in both languages", () => {
    for (const x of IDEAS) for (const l of [0, 1]) {
      expect(x.q[l].length).toBeLessThanOrEqual(120);
      expect(Math.max(x.a[l].length, x.b[l].length)).toBeLessThanOrEqual(60);
      expect(x.a[l]).not.toBe(x.b[l]);
    }
  });
  it("starts with another one tomorrow and leaves out what was asked, in either language", () => {
    const today = voteIdeas("2026-12-25", "ar", []), next = voteIdeas("2026-12-26", "ar", []);
    expect(today).toHaveLength(IDEAS.length);
    expect(next[0].q).toBe(today[1].q);
    const left = voteIdeas("2026-12-25", "ar", [{ title: IDEAS[1].q[0] }]);
    expect(left.map((x) => x.q)).not.toContain(IDEAS[1].q[1]);
    expect(voteIdeas("2026-12-25", "en", IDEAS.map((x) => ({ title: x.q[1] })))).toEqual([]);
  });
});
