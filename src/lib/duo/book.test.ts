import { describe, expect, it } from "vitest";
import { pagesOf, PH, wrap, type BookDay, type Row } from "./book";

const day = (n: number, rows: number[]) => ({
  day: { day: `2027-01-0${n}`, title: "", sub: "", bloomed: true, hearts: [], blocks: [] } as BookDay,
  rows: rows.map((h): Row => ({ h, items: [{ b: { k: "pic", path: "x" }, x: 0, w: 1 }] })),
});

describe("the wedding book", () => {
  it("keeps every page inside the paper, and never leaves a date alone at its foot", () => {
    const pages = pagesOf([day(1, [520, 400]), day(2, [620]), day(3, []), day(4, [400, 400, 400, 400, 400])]);
    for (const page of pages) {
      expect(page.at(-1)!.head).toBeUndefined();
      let end = 0;
      for (const p of page) {
        expect(p.y).toBeGreaterThanOrEqual(end);
        end = p.y + (p.row?.h ?? 0);
      }
      expect(end).toBeLessThanOrEqual(PH - 100);
    }
    expect(pages.flat().filter((p) => p.head)).toHaveLength(3); // an empty day has no place in it
    expect(pages.flat().filter((p) => p.row)).toHaveLength(8);
  });
  it("breaks words into lines, and a word longer than a line too", () => {
    expect(wrap((s) => s.length, "one two three", 7)).toEqual(["one two", "three"]);
    expect(wrap((s) => s.length, "aaaaaaaaaa b", 4)).toEqual(["aaaa", "aaaa", "aa b"]);
  });
});
