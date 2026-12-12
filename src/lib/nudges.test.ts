import { describe, expect, it } from "vitest";
import { partTime } from "./nudges";

describe("partTime", () => {
  it("gives a time for each part of the day", () => {
    expect(partTime("morning")).toBe("09:00");
    expect(partTime("day")).toBe("13:00");
    expect(partTime("evening")).toBe("21:30");
  });
});
