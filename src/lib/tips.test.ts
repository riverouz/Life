import { describe, expect, it } from "vitest";
import { TIPS, tipFor } from "./tips";

describe("tips", () => {
  it("gives a new tip each day and comes back round", () => {
    const a = tipFor("sleep", "2026-12-11");
    expect(tipFor("sleep", "2026-12-12")).not.toEqual(a);
    expect(tipFor("sleep", "2026-12-18")).toEqual(a);
  });
  it("has both languages for every tip", () => {
    for (const list of Object.values(TIPS)) for (const tip of list) expect(tip.en && tip.ar).toBeTruthy();
  });
});
