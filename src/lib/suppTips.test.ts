import { describe, expect, it } from "vitest";
import { suppTip } from "./suppTips";

describe("supplement timing", () => {
  it("matches common names in English and Arabic", () => {
    expect(suppTip("Creatine")?.id).toBe("creatine");
    expect(suppTip("كرياتين")?.id).toBe("creatine");
    expect(suppTip("Whey")?.id).toBe("whey");
    expect(suppTip("Vitamin D3")?.id).toBe("vitd");
    expect(suppTip("فيتامين د")?.id).toBe("vitd");
    expect(suppTip("Omega 3")?.id).toBe("omega");
    expect(suppTip("Magnesium glycinate")?.id).toBe("magnesium");
  });
  it("says nothing about names it doesn't know", () => {
    expect(suppTip("Mystery powder")).toBeNull();
  });
  it("every tip has both languages", () => {
    for (const n of ["creatine", "whey", "vitamin d", "omega", "magnesium", "zinc", "iron", "vitamin c", "multivitamin", "collagen"]) {
      const tip = suppTip(n);
      expect(tip, n).not.toBeNull();
      expect(tip!.en.length).toBeGreaterThan(10);
      expect(tip!.ar.length).toBeGreaterThan(10);
    }
  });
});
