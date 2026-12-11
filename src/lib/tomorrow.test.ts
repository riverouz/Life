import { describe, expect, it } from "vitest";
import { tomorrowItems } from "./tomorrow";

const base = { left: 40, gymDay: null, count: 8, weekday: 2, groomOff: [], suitTomorrow: false };

describe("tomorrow preview", () => {
  it("just the list on an ordinary day", () => {
    expect(tomorrowItems(base)).toEqual([{ kind: "list", n: 8 }]);
  });
  it("puts milestones and groom steps first", () => {
    const items = tomorrowItems({ ...base, left: 7, gymDay: true, weekday: 5 });
    expect(items[0]).toEqual({ kind: "milestone", n: 7 });
    expect(items.map((x) => x.kind)).toEqual(["milestone", "groom", "gym", "report", "list"]);
  });
  it("skips groom steps that were hidden", () => {
    const items = tomorrowItems({ ...base, left: 3, groomOff: ["haircut", "suit"] });
    expect(items.filter((x) => x.kind === "groom")).toEqual([]);
  });
  it("the wedding outranks everything, and nothing after it", () => {
    expect(tomorrowItems({ ...base, left: 0 })).toEqual([{ kind: "wedding" }]);
    expect(tomorrowItems({ ...base, left: -1 })).toEqual([]);
  });
  it("rest days and the suit fitting", () => {
    expect(tomorrowItems({ ...base, gymDay: false, suitTomorrow: true }).map((x) => x.kind)).toEqual(["suit", "rest", "list"]);
  });
});
