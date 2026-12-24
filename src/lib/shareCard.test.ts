import { describe, expect, it } from "vitest";
import { shareCardText } from "./shareCard";

describe("shareCardText", () => {
  it("counts days in both languages", () => {
    expect(shareCardText(106, "27 Mar 2027", "en").big).toBe("106");
    const ar = shareCardText(106, "27 Mar 2027", "ar");
    expect(ar.rtl).toBe(true);
    expect(ar.label).toBe("أيام حتى الزفاف");
    expect(shareCardText(2, "x", "ar")).toMatchObject({ big: "يومان", label: "حتى الزفاف" });
    expect(shareCardText(40, "x", "ar")).toMatchObject({ big: "40", label: "يومًا حتى الزفاف" });
  });
  it("handles the last days", () => {
    expect(shareCardText(1, "x", "en").big).toBe("Tomorrow");
    expect(shareCardText(0, "x", "ar").big).toBe("اليوم");
    expect(shareCardText(-3, "x", "en").big).toBe("Married");
  });
});
