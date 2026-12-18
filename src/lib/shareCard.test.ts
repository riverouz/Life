import { describe, expect, it } from "vitest";
import { shareCardText } from "./shareCard";

describe("shareCardText", () => {
  it("counts days in both languages", () => {
    expect(shareCardText(106, "27 Mar 2027", "en", "").big).toBe("106");
    const ar = shareCardText(106, "27 Mar 2027", "ar", "");
    expect(ar.rtl).toBe(true);
    expect(ar.line).toContain("بسبس");
  });
  it("uses the falcon's own name", () => {
    expect(shareCardText(40, "x", "en", "Zuhair").line).toContain("Zuhair");
  });
  it("handles the last days", () => {
    expect(shareCardText(1, "x", "en", "").big).toBe("Tomorrow");
    expect(shareCardText(0, "x", "ar", "").big).toBe("اليوم");
    expect(shareCardText(-3, "x", "en", "").label).toBe("Married");
  });
});
