import { describe, expect, it } from "vitest";
import { DEFAULT_PREFS } from "./prefs";
import { nativeReminders } from "./nativeReminders";
import type { Habit } from "./db";

const habit = (id: string, remindAt: string | null) =>
  ({ id, name: "Walk", emoji: "🚶", kind: "habit", startDay: "2026-12-01", remindAt, frequency: "daily", archived: false }) as unknown as Habit;

const base = {
  today: "2026-12-19" as const,
  tz: "Asia/Baghdad",
  lang: "en" as const,
  left: 98,
  remindersOn: true,
  doneDays: new Map<string, Set<string>>(),
  prefs: { ...DEFAULT_PREFS, notify: { ...DEFAULT_PREFS.notify, bedtime: false, checkin: true, checkinAt: "21:30" } },
  now: Date.parse("2026-12-19T09:00:00Z"), // 12:00 in Baghdad
};

describe("reminders the phone keeps", () => {
  it("lists habits still ahead with a Done button, and the evening check-in", () => {
    const list = nativeReminders({ ...base, habits: [habit("a", "10:00"), habit("b", "18:00")] });
    const ids = list.map((r) => r.id);
    expect(ids).not.toContain("h-a-2026-12-19"); // 10:00 has passed
    expect(ids).toContain("h-b-2026-12-19");
    expect(ids).toContain("h-a-2026-12-20");
    expect(ids).toContain("c-2026-12-19");
    const b = list.find((r) => r.id === "h-b-2026-12-19")!;
    expect(b).toMatchObject({ kind: "habit", habitId: "b", button: "Done", day: "2026-12-19" });
    expect(b.at).toBe(Date.parse("2026-12-19T15:00:00Z"));
  });
  it("rings once for a timed one-off to-do, with a Done button, and never for a done one", () => {
    const tasks = [
      { id: "t1", title: "Dentist", emoji: "🦷", day: "2026-12-19", time: "16:00", done: false },
      { id: "t2", title: "Tailor", emoji: "📞", day: "2026-12-19", time: null, done: false },
      { id: "t3", title: "Flowers", emoji: "💐", day: "2026-12-20", time: "10:00", done: true },
    ];
    const list = nativeReminders({ ...base, habits: [], tasks });
    const mine = list.filter((r) => r.id.startsWith("t-"));
    expect(mine).toHaveLength(1);
    expect(mine[0]).toMatchObject({ id: "t-t1", kind: "habit", button: "Done", title: "🦷 Dentist", at: Date.parse("2026-12-19T13:00:00Z") });
  });
  it("skips what's done, and stays quiet while travelling", () => {
    const done = new Map([["b", new Set(["2026-12-19"])]]);
    expect(nativeReminders({ ...base, habits: [habit("b", "18:00")], doneDays: done }).some((r) => r.id === "h-b-2026-12-19")).toBe(false);
    const away = nativeReminders({ ...base, habits: [], prefs: { ...base.prefs, travel: true } });
    expect(away).toEqual([]);
  });
  it("adds +1 glass reminders only when water pings are on", () => {
    expect(nativeReminders({ ...base, habits: [] }).some((r) => r.kind === "water")).toBe(false);
    const on = nativeReminders({ ...base, habits: [], prefs: { ...base.prefs, notify: { ...base.prefs.notify, water: true, waterEveryMin: 120 } } });
    expect(on.filter((r) => r.kind === "water").every((r) => r.button === "+1 glass")).toBe(true);
    expect(on.length).toBeLessThanOrEqual(40);
  });
});
