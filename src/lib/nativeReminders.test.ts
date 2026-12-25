import { describe, expect, it } from "vitest";
import { DEFAULT_PREFS } from "./prefs";
import { LATER_MIN, nativeReminders, nightAfter, openReminders } from "./nativeReminders";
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

describe("Later on a reminder", () => {
  const at = (iso: string) => Date.parse(`${iso}:00+03:00`);
  const night = (iso: string, bed = "23:00", wake = "07:00") => {
    const n = nightAfter(at(iso), iso.slice(0, 10), bed, wake, "Asia/Baghdad");
    return [n.bed, n.wake];
  };

  it("goes on habits and things to do, in both languages, and on nothing else", () => {
    const tasks = [{ id: "t1", title: "Dentist", emoji: "🦷", day: "2026-12-19", time: "16:00", done: false }];
    const prefs = { ...base.prefs, notify: { ...base.prefs.notify, water: true, bedtime: true } };
    const list = nativeReminders({ ...base, habits: [habit("b", "18:00")], tasks, prefs });
    expect(list.filter((r) => r.later).map((r) => r.kind)).toEqual(list.filter((r) => r.kind === "habit").map((r) => r.kind));
    expect(list.find((r) => r.id === "t-t1")).toMatchObject({ later: "Later", laterMin: LATER_MIN, laterBy: at("2026-12-19T23:00"), laterNext: at("2026-12-20T07:00"), laterMorning: "From last night." });
    expect(nativeReminders({ ...base, lang: "ar", habits: [habit("b", "18:00")] })[0].later).toBe("لاحقًا");
  });
  it("knows the night after a reminder", () => {
    expect(night("2026-12-19T18:00")).toEqual([at("2026-12-19T23:00"), at("2026-12-20T07:00")]);
    // Past bedtime already: the night it is in.
    expect(night("2026-12-19T23:30")).toEqual([at("2026-12-19T23:00"), at("2026-12-20T07:00")]);
    expect(night("2026-12-20T01:00")).toEqual([at("2026-12-19T23:00"), at("2026-12-20T07:00")]);
    // Bed after midnight, and sleeping by day.
    expect(night("2026-12-19T18:00", "01:30", "09:00")).toEqual([at("2026-12-20T01:30"), at("2026-12-20T09:00")]);
    expect(night("2026-12-19T20:00", "08:00", "15:00")).toEqual([at("2026-12-20T08:00"), at("2026-12-20T15:00")]);
  });
  it("names what still waits for an answer, also when its time has passed", () => {
    const tasks = [
      { id: "t1", title: "Dentist", emoji: "🦷", day: "2026-12-18", time: "16:00", done: false },
      { id: "t2", title: "Tailor", emoji: "📞", day: "2026-12-19", time: "09:00", done: true },
    ];
    const done = new Map([["b", new Set(["2026-12-19"])]]);
    const open = openReminders({ ...base, habits: [habit("a", "10:00"), habit("b", "18:00"), habit("c", null)], doneDays: done, tasks });
    expect(open).toContain("h-a-2026-12-19");
    expect(open).toContain("h-b-2026-12-18"); // last night's, put off to this morning
    expect(open).not.toContain("h-b-2026-12-19");
    expect(open.some((x) => x.startsWith("h-c"))).toBe(false);
    expect(open).toContain("t-t1");
    expect(open).not.toContain("t-t2");
    expect(openReminders({ ...base, remindersOn: false, habits: [habit("a", "10:00")] })).toEqual([]);
  });
  it("names every reminder it hands over", () => {
    const i = { ...base, habits: [habit("a", "10:00"), habit("b", "18:00")], tasks: [{ id: "t1", title: "x", emoji: "", day: "2026-12-20", time: "16:00", done: false }] };
    const open = openReminders(i);
    for (const r of nativeReminders(i).filter((x) => x.kind === "habit")) expect(open).toContain(r.id);
  });
});
