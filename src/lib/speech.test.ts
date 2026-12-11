import { describe, expect, it } from "vitest";
import { clock, paceOf, practiceSummary, readingSeconds, speechFit, wordCount } from "./speech";

describe("speech", () => {
  it("counts words and reading time", () => {
    expect(wordCount("  ")).toBe(0);
    expect(wordCount("thank you all for coming")).toBe(5);
    expect(readingSeconds("word ".repeat(130))).toBe(60);
    expect(readingSeconds("كلمة ".repeat(110))).toBe(60);
  });
  it("formats and judges length", () => {
    expect(clock(125)).toBe("2:05");
    expect(speechFit(0)).toBe("empty");
    expect(speechFit(60)).toBe("short");
    expect(speechFit(150)).toBe("good");
    expect(speechFit(300)).toBe("long");
  });
  it("summarises practice", () => {
    expect(practiceSummary([], 120).count).toBe(0);
    const runs = [100, 140, 125, 122, 118].map((secs) => ({ day: "2026-12-11", secs }));
    const s = practiceSummary(runs, 120);
    expect(s).toMatchObject({ count: 5, last: 118, best: 122, ready: true });
    expect(practiceSummary(runs.slice(0, 3), 120).ready).toBe(false);
  });
});

describe("pace", () => {
  it("flags a rushed run and a very slow one", () => {
    expect(paceOf(60, 100)).toBe("fast");
    expect(paceOf(100, 100)).toBe("good");
    expect(paceOf(150, 100)).toBe("slow");
    expect(paceOf(0, 100)).toBeNull();
  });
});
