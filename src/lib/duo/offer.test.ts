import { describe, expect, it } from "vitest";
import { addDays } from "../dates";
import { offerId, offerOf } from "./offer";
import type { Duel } from "./types";

const FRI = "2026-12-25";
const week = (mine: Record<string, number>, theirs: Record<string, number>, until = FRI) => [...Array(7)].flatMap((_, i) => [{ user_id: "a", day: addDays(until, -1 - i), data: mine }, { user_id: "b", day: addDays(until, -1 - i), data: theirs }]);
const duel = (p: Partial<Duel>): Duel => ({ id: "d", starts: "2026-12-11", metric: "steps", stake: "stake.dinner", asked_by: "a", accepted_at: "x", closed_at: "x", winner: null, ...p });
const of = (p: Partial<Parameters<typeof offerOf>[0]> = {}) => offerOf({ today: FRI, days: [], duels: [], me: "a", seen: [], ...p });

describe("the duel Life offers", () => {
  it("comes on Friday and Saturday, and counts from Friday", () => {
    expect([0, 1, 2, 3, 4, 5, 6].map((i) => of({ today: addDays("2026-12-24", i) })?.friday)).toEqual([undefined, FRI, FRI, undefined, undefined, undefined, undefined]);
  });
  it("picks last week's closest race, the same on both phones and on both days", () => {
    const days = week({ steps: 8000, sleep: 420, water: 7 }, { steps: 5000, sleep: 415, water: 3 });
    expect(of({ days })).toMatchObject({ metric: "sleep", was: { mine: 2940, theirs: 2905 } });
    expect(of({ days, me: "b" })).toMatchObject({ metric: "sleep", was: { mine: 2905, theirs: 2940 } });
    expect(of({ days, today: "2026-12-26" })).toEqual(of({ days }));
  });
  it("doesn't offer the same thing twice in a row, as long as there is something else", () => {
    const days = week({ steps: 8000, sleep: 420 }, { steps: 5000, sleep: 415 }), last = duel({ metric: "sleep", stake: of()!.stake });
    expect(of({ days, duels: [last] })?.metric).toBe("steps");
    expect(of({ days, duels: [last] })?.stake).not.toBe(last.stake);
    expect(of({ days: week({ sleep: 420 }, { sleep: 415 }), duels: [last] })?.metric).toBe("sleep");
  });
  it("starts with steps when nothing is known yet", () => expect(of()).toMatchObject({ metric: "steps", was: null }));
  it("stays quiet while one is on or asked for, once the week had one, and after a no", () => {
    expect(of({ duels: [duel({ closed_at: null })] })).toBeNull();
    expect(of({ duels: [duel({ closed_at: null, accepted_at: null })] })).toBeNull();
    expect(of({ duels: [duel({ starts: FRI })] })).toBeNull();
    expect(of({ seen: [offerId(FRI)] })).toBeNull();
    expect(of({ today: "2027-01-01", seen: [offerId(FRI)] })).not.toBeNull();
  });
});
