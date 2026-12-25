import { describe, expect, it } from "vitest";
import { lookBack, tilt } from "./onThisDay";

describe("lookBack", () => {
  const today = "2026-12-11";
  it("shows a real drop and the note from a month ago", () => {
    const r = lookBack(
      [
        { day: "2026-11-10", weightKg: 104.2 },
        { day: "2026-11-12", weightKg: 104 },
        { day: "2026-12-10", weightKg: 101.5 },
      ],
      [{ day: "2026-11-11", text: "  First week.\nHard but  ok. " }],
      today,
    );
    expect(r).toEqual({ then: "2026-11-11", lostKg: 2.7, thenKg: 104.2, nowKg: 101.5, note: "First week. Hard but ok." });
  });
  it("leaves out a gain and stays quiet with nothing else", () => {
    expect(lookBack([{ day: "2026-11-11", weightKg: 100 }, { day: "2026-12-11", weightKg: 101 }], [], today)).toBeNull();
  });
  it("needs a recent weigh-in to compare", () => {
    expect(lookBack([{ day: "2026-11-11", weightKg: 104 }, { day: "2026-11-30", weightKg: 100 }], [], today)).toBeNull();
  });
  it("clips a long note", () => {
    const r = lookBack([], [{ day: "2026-11-11", text: "a".repeat(300) }], today);
    expect(r?.note?.length).toBe(140);
    expect(r?.note?.endsWith("…")).toBe(true);
  });
});

it("leans the seesaw further for more, and never to the ground", () => {
  expect(tilt(0)).toBe(0);
  expect(tilt(0.3)).toBeGreaterThan(5);
  expect(tilt(3)).toBeGreaterThan(tilt(1));
  expect(tilt(40)).toBe(15);
});
