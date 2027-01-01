import { describe, expect, it } from "vitest";
import { latestCalmCheck } from "@/components/care/CalmCheck";
import { isOn, posOf } from "./duo/day";
import { flowerAt, spots } from "./duo/garden";
import { goesAt } from "./duo/letters";
import { monthsOn } from "./duo/marks";
import { amount, goalSteps, goalSum } from "./duo/rules";
import { nudgeHours, waitingFor } from "./duo/waiting";

describe("Waves 72-75 Duo lib hardening & CalmCheck fix", () => {
  it("ignores BodyScan/Grounding rows in latestCalmCheck() so CalmCheckCard never renders NaN", () => {
    const res = latestCalmCheck([
      { day: "2026-12-20", data: { what: "scan", minutes: 3 } },
      { day: "2026-12-19", data: { what: "ground", minutes: 2 } },
      { day: "2026-12-18", data: { before: 4, after: 2 } },
    ]);
    expect(res).toEqual({ before: 4, after: 2 });
    expect(latestCalmCheck([{ day: "2026-12-20", data: { what: "scan", minutes: 3 } }])).toBeNull();
  });

  it("fixes sleep minute rollover (59.6 -> 1:00) and zero/non-finite goal guards in duo/rules.ts", () => {
    expect(amount("sleep", 59.6)).toBe("1:00");
    expect(amount("sleep", Number.NaN)).toBe("0:00");
    expect(amount("steps", Number.NaN)).toBe("0");
    expect(
      goalSum(
        { id: "g1", title: "Walk", target: 0, unit: "km", kind: "walk", created_at: "2026-12-01", done_at: null } as never,
        [{ id: "a1", goal_id: "g1", user_id: "u1", amount: Number.NaN, created_at: "2026-12-01" } as never],
        "u1",
      ),
    ).toEqual({ mine: 0, theirs: 0, share: 0 });
    expect(goalSteps(Number.NaN)).toEqual([1]);
    expect(goalSteps(-5)).toEqual([1]);
  });

  it("guards malformed clocks in duo/day.ts and duo/waiting.ts", () => {
    expect(posOf("99:99")).toBe(1440);
    expect(posOf("08:30")).toBe(210);
    expect(isOn(Number.NaN)).toBe(false);
    expect(nudgeHours("bad", "99:99")).toEqual([600, 1260]);
    const list = waitingFor(
      {
        me: "u1",
        reveals: [{ id: "r1", kind: "meal", day: "2026-12-01", slot: "lunch", done: ["u2"], opened_at: null, eaten_at: null, created_at: "not-a-date" } as never],
        cakes: [{ id: "c1", job_id: "j1", theirs_in: true, mine: null, done_at: null, in_at: "bad" } as never],
      },
      [{ id: "g1", kind: "four", moves: 2, moved_at: "bad" } as never],
      Date.now(),
      { seen: () => false },
    );
    expect(list).toEqual([]);
  });

  it("guards invalid dates in duo/letters.ts, duo/marks.ts, and coordinates in duo/garden.ts", () => {
    expect(goesAt({ id: "l1", body: "hi", at: "not-a-date", created_at: "2026-12-01" }, null)).toBeNull();
    expect(monthsOn("bad-day", 1)).toBe("bad-day");
    expect(spots(Number.NaN).length).toBe(1);
    expect(flowerAt([], Number.NaN, 100)).toBeNull();
  });
});
