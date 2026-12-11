import { describe, expect, it } from "vitest";
import { planNow } from "./weddingDay";

describe("wedding-day plan", () => {
  const items = [
    { time: "16:30", label: "Dress" },
    { time: "08:00", label: "Wake" },
    { time: "11:00", label: "Barber" },
  ];
  it("finds the step under way and the next one", () => {
    expect(planNow(items, "07:00")).toMatchObject({ current: -1, next: 0 });
    expect(planNow(items, "11:00")).toMatchObject({ current: 1, next: 2 });
    expect(planNow(items, "23:00")).toMatchObject({ current: 2, next: -1 });
    expect(planNow(items, "12:00").sorted.map((x) => x.label)).toEqual(["Wake", "Barber", "Dress"]);
    expect(planNow([], "12:00")).toMatchObject({ current: -1, next: -1 });
  });
});
