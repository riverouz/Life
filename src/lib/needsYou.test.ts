import { describe, expect, it } from "vitest";
import { whatNeedsYou } from "./needsYou";

describe("whatNeedsYou", () => {
  it("puts carried and overdue first, then today, then late rows, naming each once", () => {
    const out = whatNeedsYou({
      today: "2026-12-19",
      now: "15:00",
      tasks: [
        { id: "a", title: "Dentist", day: "2026-12-19", time: "16:00", done: false },
        { id: "b", title: "Call tailor", day: "2026-12-18", time: null, done: false },
        { id: "c", title: "Done one", day: "2026-12-19", time: null, done: true },
        { id: "d", title: "Buy flowers", day: "2026-12-19", time: "09:00", done: false },
      ],
      wedding: [
        { id: "guests", title: "Finish the guest list", day: "2026-12-10" },
        { id: "rings", title: "Pick the rings", day: "2026-12-19" },
      ],
      late: [{ key: "h1", title: "Gym" }, { key: "h2", title: "dentist" }],
    });
    expect(out.map((n) => n.title)).toEqual(["Call tailor", "Finish the guest list", "Buy flowers", "Dentist", "Pick the rings", "Gym"]);
  });
  it("is empty on a clear day", () => {
    expect(whatNeedsYou({ today: "2026-12-19", now: "08:00", tasks: [], wedding: [], late: [] })).toEqual([]);
  });
});
