import { describe, expect, it } from "vitest";
import type { Entry } from "./db";
import { foldText, journalLines, promptFor, searchJournal } from "./journal";

const e = (id: string, day: string, text: string, mood?: number): Entry => ({
  id,
  kind: "journal",
  day,
  data: { text, mood: mood ?? null, tags: [] },
  deleted: false,
  updatedAt: "2026-12-12T00:00:00Z",
  dirty: 0,
});

describe("journal", () => {
  it("lists pages newest first and reads an old day note only where there's no page", () => {
    const lines = journalLines(
      [e("journal|2026-12-10", "2026-12-10", "Long day at work", 3), e("j2", "2026-12-11", "  "), e("j3", "2026-12-12", "Suit fitting went well", 9)],
      new Map([
        ["2026-12-10", "old note"],
        ["2026-12-09", "first note"],
      ]),
    );
    expect(lines.map((l) => l.day)).toEqual(["2026-12-12", "2026-12-10", "2026-12-09"]);
    expect(lines[0].mood).toBeNull(); // out of range
    expect(lines[1]).toMatchObject({ text: "Long day at work", mood: 3 });
    expect(lines[2]).toMatchObject({ id: "note|2026-12-09", text: "first note" });
  });

  it("finds every word, ignoring case, Arabic hamza and diacritics", () => {
    const lines = journalLines([e("a", "2026-12-01", "Talked to Ahmed about the hall"), e("b", "2026-12-02", "رحت ويه أحمد للقاعة")], new Map());
    expect(searchJournal(lines, "ahmed HALL").map((l) => l.id)).toEqual(["a"]);
    expect(searchJournal(lines, "احمد").map((l) => l.id)).toEqual(["b"]);
    expect(searchJournal(lines, "  ")).toHaveLength(2);
    expect(searchJournal(lines, "ahmed suit")).toHaveLength(0);
    expect(foldText("مَدرسة")).toBe("مدرسه");
  });

  it("keeps one question all day and changes it each day", () => {
    expect(promptFor("2026-12-12")).toBe(promptFor("2026-12-12"));
    expect(promptFor("2026-12-12")).not.toBe(promptFor("2026-12-13"));
    expect(promptFor("2026-12-12", 1)).toBe(promptFor("2026-12-13"));
  });
});
