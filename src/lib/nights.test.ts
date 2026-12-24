import { describe, expect, it } from "vitest";
import { nightsOf } from "./nights";

const days = ["2026-12-20", "2026-12-21", "2026-12-22", "2026-12-23"];
describe("nights on one clock", () => {
  it("hangs a night from falling asleep to waking, past midnight too", () => {
    const n = nightsOf(days, new Map([[days[0], 8], [days[1], 6], [days[2], 8]]), new Map([[days[0], "07:00"], [days[1], "07:00"], [days[2], "08:00"]]));
    expect(n.bars[3]).toBeNull();
    expect(n.bars[0]!.from).toBeLessThan(n.bars[2]!.from); // 23:00 is before midnight
    expect(n.bars[1]!.from).toBeGreaterThan(n.bars[2]!.from);
    expect(n.bars[0]!.to).toBe(n.bars[1]!.to);
    expect(n.marks.map((m) => m.label)).toEqual(["0:00", "4:00"]);
    for (const b of n.bars) if (b) { expect(b.from).toBeGreaterThanOrEqual(0); expect(b.to).toBeLessThanOrEqual(1); }
  });
  it("lays a night with no hour where the others end", () => {
    const n = nightsOf(days, new Map(days.map((d) => [d, 7])), new Map([[days[0], "06:00"], [days[1], "07:00"], [days[2], "08:00"]]));
    expect(n.bars[3]).toEqual(n.bars[1]);
  });
  it("only tells how long when too few hours are known", () => {
    const n = nightsOf(days, new Map([[days[0], 8], [days[1], 4]]), new Map([[days[0], "07:00"]]));
    expect(n.marks).toEqual([]);
    expect(n.bars[0]).toEqual({ from: 0, to: 1 });
    expect(n.bars[1]).toEqual({ from: 0.5, to: 1 });
  });
  it("holds with nothing noted", () => expect(nightsOf(days, new Map(), new Map()).bars).toEqual([null, null, null, null]));
});
