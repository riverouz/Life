import { describe, expect, it } from "vitest";
import { bothDays, askedOf, halfOn, halvesOf, planOf, runOfTwo, sharedNow, toSend, waitingFor } from "./habits";
import type { State } from "./store";
import type { SharedHabit } from "./types";

const h = (id: string, p: Partial<SharedHabit> = {}): SharedHabit => ({ id, name: "Walk", emoji: "🚶", plan: { frequency: "daily", everyN: 1, days: "0123456" }, start: "2026-12-01", asked_by: 0, yes_at: "2026-12-01T10:00:00Z", gone_at: null, at: "2026-12-01T09:00:00Z", ...p });
const rows = (seat: 0 | 1, days: number[]) => days.map((d) => ({ habit_id: "a", day: `2026-12-${String(d).padStart(2, "0")}`, seat }));

describe("a habit for the two of us", () => {
  it("a day is whole only when both halves are in", () => {
    const two = halvesOf([...rows(0, [20, 21]), ...rows(1, [21, 22])], "a", 0);
    expect(["2026-12-20", "2026-12-21", "2026-12-22", "2026-12-23"].map((d) => halfOn(two, d))).toEqual(["mine", "both", "theirs", "none"]);
  });
  it("the run counts whole days, and today only breaks nothing until it's over", () => {
    const plan = planOf(h("a"));
    expect(runOfTwo(halvesOf([...rows(0, [20, 21, 22]), ...rows(1, [20, 21, 22, 23])], "a", 0), plan, "2026-12-23")).toBe(3);
    expect(runOfTwo(halvesOf([...rows(0, [20, 21, 22, 23]), ...rows(1, [20, 22, 23])], "a", 0), plan, "2026-12-23")).toBe(2);
    expect(runOfTwo(halvesOf([], "a", 0), plan, "2026-12-23")).toBe(0);
  });
  it("skips the days it isn't due", () => {
    // 2026-12-20 is a Sunday: due on Sundays and Tuesdays only.
    const plan = planOf(h("a", { plan: { frequency: "days", everyN: 1, days: "02" } }));
    expect(runOfTwo(halvesOf([...rows(0, [20, 22]), ...rows(1, [20, 22])], "a", 0), plan, "2026-12-23")).toBe(2);
  });
  it("sends only what differs, and only days this phone knows", () => {
    const logs = [{ day: "2026-12-20", done: true }, { day: "2026-12-21", done: false }, { day: "2026-12-22", done: true }, { day: "2026-12-24", done: true }, { day: "2026-12-01", done: true }];
    expect(toSend(logs, new Set(["2026-12-21", "2026-12-22", "2026-12-19"]), "2026-12-10", "2026-12-23")).toEqual([{ day: "2026-12-20", on: true }, { day: "2026-12-21", on: false }]);
  });
  it("knows what is live, what waits for me and what waits for them", () => {
    const s = { phase: "paired", me: "me", members: [{ user_id: "me", seat: 0 }, { user_id: "her", seat: 1 }], shared: [h("live"), h("mine", { yes_at: null }), h("hers", { yes_at: null, asked_by: 1 }), h("ended", { gone_at: "2026-12-20T00:00:00Z" })] } as unknown as State;
    expect(sharedNow(s).map((x) => x.id)).toEqual(["live"]);
    expect(askedOf(s).map((x) => x.id)).toEqual(["hers"]);
    expect([waitingFor(s, "mine"), waitingFor(s, "hers")]).toEqual([true, false]);
    expect(sharedNow({ ...s, phase: "none" } as State)).toEqual([]);
  });
  it("counts a day once, however many habits both did on it", () => {
    const b = [...rows(0, [20, 21]), ...rows(1, [20, 21])].map((r) => ({ ...r, habit_id: "b" }));
    expect(bothDays([...rows(0, [20, 21, 22]), ...rows(1, [21, 23]), ...b])).toBe(2);
    expect(bothDays([...rows(0, [20]), ...b.filter((r) => r.seat === 1)])).toBe(0);
  });
});
