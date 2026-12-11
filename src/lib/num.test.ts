import { describe, expect, it } from "vitest";
import { normalizeNum, readNum } from "./num";

describe("readNum", () => {
  it("reads Western digits and a comma decimal", () => {
    expect(readNum("75.5")).toBe(75.5);
    expect(readNum("75,5")).toBe(75.5);
    expect(readNum(" 80 ")).toBe(80);
  });
  it("reads Arabic and Persian digits", () => {
    expect(readNum("٧٥٫٥")).toBe(75.5);
    expect(readNum("۷۵٫۵")).toBe(75.5);
    expect(readNum("١٠٠")).toBe(100);
  });
  it("keeps Number's behaviour for empty and junk", () => {
    expect(readNum("")).toBe(0);
    expect(readNum("abc")).toBeNaN();
    expect(normalizeNum("١٬٢٠٠")).toBe("1200");
  });
});
