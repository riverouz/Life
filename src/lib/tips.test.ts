import { describe, expect, it } from "vitest";
import { RAMADAN_TIPS, TIPS, tipFor } from "./tips";

describe("tips", () => {
  it("gives a new tip each day and comes back round", () => {
    const a = tipFor("sleep", "2026-12-11");
    expect(tipFor("sleep", "2026-12-12")).not.toEqual(a);
    expect(tipFor("sleep", "2026-12-11")).toEqual(a);
    const later = new Date(Date.UTC(2026, 11, 11 + TIPS.sleep.length)).toISOString().slice(0, 10);
    expect(tipFor("sleep", later)).toEqual(a);
  });
  it("has both languages for every tip", () => {
    for (const list of Object.values(TIPS)) for (const tip of list) expect(tip.en && tip.ar).toBeTruthy();
  });
  it("switches food and sleep tips in Ramadan, and leaves the rest", () => {
    expect(RAMADAN_TIPS.fuel).toContainEqual(tipFor("fuel", "2026-12-11", true));
    expect(RAMADAN_TIPS.sleep).toContainEqual(tipFor("sleep", "2026-12-11", true));
    expect(tipFor("groom", "2026-12-11", true)).toEqual(tipFor("groom", "2026-12-11"));
    for (const list of Object.values(RAMADAN_TIPS)) for (const tip of list ?? []) expect(tip.en && tip.ar).toBeTruthy();
  });
});
