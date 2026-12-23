import { describe, expect, it } from "vitest";
import { toPdf } from "./pdf";

describe("toPdf", () => {
  it("points at every object exactly", async () => {
    const jpeg = new Blob([new Uint8Array([255, 216, 0, 200, 255, 217])]);
    const pdf = toPdf([{ jpeg, w: 10, h: 20 }, { jpeg, w: 10, h: 20 }]);
    const s = Buffer.from(await pdf.arrayBuffer()).toString("latin1");
    const xref = Number(s.match(/startxref\n(\d+)/)![1]);
    expect(s.slice(xref, xref + 4)).toBe("xref");
    const rows = s.slice(xref).match(/^\d{10} 00000 n $/gm)!;
    expect(rows).toHaveLength(8);
    rows.forEach((r, i) => expect(s.slice(Number(r.slice(0, 10))).startsWith(`${i + 1} 0 obj`)).toBe(true));
    expect(s).toContain("/Count 2/Kids[3 0 R 6 0 R]");
  });
});
