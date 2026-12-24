import { describe, expect, it } from "vitest";
import { barOf, homeOrder, partOf24 } from "./now";

describe("home through the day", () => {
  it("splits the day in four", () => {
    expect([4, 10, 11, 16, 17, 20, 21, 23, 0, 3].map(partOf24)).toEqual(["morning", "morning", "noon", "noon", "evening", "evening", "night", "night", "night", "night"]);
  });
  it("asks about the night until it's noted, then moves on to breakfast", () => {
    const at = { part: "morning", plate: "empty", question: "empty" } as const;
    expect(homeOrder({ ...at, slept: false })).toEqual(["sleep", "plate", "question", "game"]);
    expect(homeOrder({ ...at, slept: true })).toEqual(["plate", "question", "game"]);
    expect(homeOrder({ ...at, slept: null })[0]).toBe("plate");
  });
  it("leads with the plates at noon and gives way once mine is in", () => {
    const at = { part: "noon", slept: true } as const;
    expect(homeOrder({ ...at, plate: "theirs", question: "empty" })[0]).toBe("plate");
    expect(homeOrder({ ...at, plate: "mine", question: "theirs" })[0]).toBe("question");
    expect(homeOrder({ ...at, plate: "open", question: "open" })[0]).toBe("plate");
    expect(homeOrder({ ...at, plate: "open", question: null })).toEqual(["plate", "game"]);
  });
  it("leads with the question at night, even when it was forgotten all day", () => {
    const at = { part: "night", slept: false } as const;
    expect(homeOrder({ ...at, plate: "empty", question: "empty" })[0]).toBe("question");
    expect(homeOrder({ ...at, plate: "theirs", question: "mine" })[0]).toBe("plate");
    expect(homeOrder({ ...at, plate: "open", question: "open" })[0]).toBe("question");
  });
  it("shows every card once, whatever leads", () => {
    for (const part of ["morning", "noon", "evening", "night"] as const) for (const slept of [true, false]) {
      const order = homeOrder({ part, slept, plate: "open", question: "empty" });
      expect(new Set(order).size).toBe(order.length);
      expect(order).toEqual(expect.arrayContaining(["plate", "question", "game"]));
    }
  });
  it("leads with good night once it is late, and keeps it small before that", () => {
    const at = { part: "night", slept: true, plate: "empty", question: "empty" } as const;
    expect(homeOrder({ ...at, night: "lead" })).toEqual(["night", "plate", "question", "game"]);
    expect(homeOrder({ ...at, night: "tile" })).toEqual(["question", "night", "plate", "game"]);
    expect(homeOrder({ ...at, night: null })).not.toContain("night");
  });
  it("measures a bar against a good day, and never past its end", () => {
    expect(barOf("water", 4, 0, 8)).toBe(0.5);
    expect(barOf("steps", 16000, 4000)).toBe(1);
    expect(barOf("steps", 4000, 16000)).toBe(0.25);
    expect(barOf("sleep", 0, 0)).toBe(0);
  });
});
