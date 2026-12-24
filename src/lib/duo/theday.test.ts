import { describe, expect, it } from "vitest";
import { place, words } from "../../../supabase/functions/duo-push/words";
import { addDays, type Day } from "../dates";
import { freeClock, isOn, mineFor, nowPos, planAt, posOf, pushBack, stepsOf } from "./day";
import { backThen, best } from "./then";
import { KINDS } from "./things";
import { askedOf, bothDays, daysIn, lastDays, mineIn, theirsIn, twoOf, twoStats } from "./twos";
import type { HabitTwo, Post, Thing } from "./types";

const step = (id: string, clock: string | null, p: Partial<Thing> = {}): Thing => ({ id, list: "day", title: id, note: null, kind: "party", who: "both", day: null, clock, done_at: null, done_by: null, at: "2026-12-01", ...p }) as Thing;

describe("the wedding day", () => {
  const steps = stepsOf([step("cake", "23:30"), step("late", "00:45"), step("barber", "09:00", { who: "0" }), step("hair", "10:00", { who: "1" }), step("open", null), step("zaffa", "19:00"), { ...step("sofa", null), list: "home" }]);
  it("runs from five to five, so what comes after midnight comes last", () => {
    expect(steps.map((t) => t.id)).toEqual(["barber", "hair", "zaffa", "cake", "late", "open"]);
    expect([posOf("05:00"), posOf("04:59")]).toEqual([0, 1439]);
  });
  it("knows where it is on both sides of midnight", () => {
    expect(nowPos("2027-01-10", "2027-01-10", 9 * 60)).toBe(240);
    expect(nowPos("2027-01-11", "2027-01-10", 60)).toBe(1200);
    expect([isOn(nowPos("2027-01-10", "2027-01-10", 299)), isOn(nowPos("2027-01-11", "2027-01-10", 299)), isOn(nowPos("2027-01-11", "2027-01-10", 300)), isOn(null)]).toEqual([false, true, false, false]);
  });
  it("says what is on, what is next, and in how long", () => {
    const now = planAt(steps, posOf("18:30"));
    expect([now.on?.id, now.next?.id, now.left]).toEqual(["hair", "zaffa", 30]);
    expect(planAt(steps, 0)).toMatchObject({ on: null, next: { id: "barber" } });
    expect(planAt(steps, 1439)).toMatchObject({ on: { id: "late" }, next: null, left: 0 });
    const done = steps.map((t) => (t.id === "hair" ? { ...t, done_at: "x" } : t));
    expect(planAt(done, posOf("18:30")).on).toBeNull();
  });
  it("moves only what is still ahead, over midnight too, and never into the next day", () => {
    expect(pushBack(steps, posOf("20:00")).map((x) => [x.t.id, x.clock])).toEqual([["cake", "23:45"], ["late", "01:00"]]);
    expect(pushBack([step("cake", "23:50")], posOf("20:00"))[0].clock).toBe("00:05");
    expect(pushBack([step("end", "04:50")], 0)).toEqual([]);
  });
  it("offers a time for the next one, and gives each phone its own part", () => {
    expect([freeClock([]), freeClock(steps), freeClock([step("x", "04:30")])]).toEqual(["09:00", "01:45", "04:59"]);
    expect(mineFor(steps, 0).map((x) => x.id)).toEqual(["barber", "zaffa", "cake", "late"]);
    expect(mineFor(steps, 1)[0]).toEqual({ id: "hair", time: "10:00", label: "hair" });
  });
  it("only suggests steps with a time the database takes", () => {
    for (const k of KINDS.day) for (const x of k.ideas) expect(x[2]).toMatch(/^([01]\d|2[0-3]):[0-5]\d$/);
  });
});

describe("habits for two", () => {
  const today: Day = "2026-12-24", back = (n: number) => addDays(today, -n);
  const t = (p: Partial<HabitTwo> = {}): HabitTwo => ({ id: "t", title: "Walk", art: "🚶", plan: { frequency: "daily", everyN: 1, days: [] }, made_by: 0, h0: "a", h1: "b", d0: [], d1: [], created_at: "2026-12-01", ...p }) as HabitTwo;
  it("know whose side is whose", () => {
    const x = t({ h1: null, d0: [back(1)] });
    expect([mineIn(x, 0), theirsIn(x, 0), mineIn(x, 1), theirsIn(x, 1)]).toEqual(["a", null, null, "a"]);
    expect(daysIn(x, 0)).toEqual([back(1)]);
    expect([askedOf([x], 1).length, askedOf([x], 0).length, askedOf([x], undefined).length]).toEqual([1, 0, 0]);
    expect([twoOf([x], "a", 0)?.id, twoOf([x], "a", 1)?.id]).toEqual(["t", undefined]);
  });
  it("count a day once both did it, and don't lose the streak before the day is over", () => {
    const mine = new Set([back(3), back(2), back(1), today]), theirs = new Set([back(4), back(3), back(2), back(1)]);
    const st = twoStats(t(), mine, theirs, today);
    expect([st.current, st.best, st.days.size]).toEqual([3, 3, 3]);
    expect(twoStats(t(), mine, new Set([...theirs, today]), today).current).toBe(4);
    expect(twoStats(t(), new Set(), new Set(), today).current).toBe(0);
  });
  it("open the matching clothes by days, however many habits they share", () => {
    const d = [back(1), back(2)];
    expect(bothDays([t({ d0: d, d1: d }), t({ d0: [back(2), back(3)], d1: [back(2), back(3)] }), t({ d0: [back(9)] })])).toBe(3);
    expect(lastDays(today)).toEqual([6, 5, 4, 3, 2, 1, 0].map(back));
  });
});

describe("this day back then", () => {
  it("looks at years first, then half a year, a hundred days and a month", () => {
    const x = backThen("2026-12-24");
    expect(x.map((d) => d.day)).toEqual(["2021-12-24", "2022-12-24", "2023-12-24", "2024-12-24", "2025-12-24", "2026-06-24", addDays("2026-12-24", -100), "2026-11-24"]);
    expect(backThen("2027-03-31").at(-1)?.day).toBe("2027-02-28");
  });
  const p = (id: string, x: Partial<Post>): Post => ({ id, author: "a", kind: "text", body: null, photo: null, meta: {}, reply_to: null, created_at: "2026-11-24", gone_at: null, ...x }) as Post;
  it("picks what says most, and nothing that says little or was taken back", () => {
    const list = [p("ok", { body: "ok" }), p("link", { body: "https://example.com/a/long/one" }), p("said", { body: "I can't wait for the day" }), p("gone", { body: "something very long that was taken back again", gone_at: "x" })];
    expect(best(list)?.id).toBe("said");
    expect(best([...list, p("pic", { kind: "photo", photo: "c/x.jpg" })])?.id).toBe("pic");
    expect(best([p("pic", { kind: "photo", photo: "c/x.jpg" }), p("kept", { body: "Marry me then", meta: { kept: true } })])?.id).toBe("kept");
    expect(best(list.slice(0, 2))).toBeNull();
  });
});

describe("what the other phone hears", () => {
  const ARABIC = /[\u0600-\u06ff]/, WRONG = /[\u06f0-\u06f9\u0660-\u0669پچژگی]/;
  it("is said in both languages and to both of them", () => {
    for (const [kind, info] of [["habit_new", { title: "Walk", art: "🚶" }], ["habit_on", { title: "Walk", art: "🚶" }], ["habit_in", { title: "Walk", art: "🚶" }], ["day_next", { title: "Zaffa", clock: "19:00" }]] as const) for (const lang of ["ar", "en"] as const) for (const role of ["bride", "groom"] as const) {
      const got = words({ kind, info, lang, role, from: "سارة" }), body = got.body.replace(/سارة|Walk|Zaffa/g, "");
      expect(got.body + got.title).toContain(info.title);
      expect(`${got.title}${got.body}`).not.toContain("undefined");
      if (lang === "ar") { expect(got.body).toMatch(ARABIC); expect(got.body).not.toMatch(WRONG); } else expect(body).not.toMatch(ARABIC);
    }
    expect(words({ kind: "day_next", info: { title: "Zaffa", clock: "19:00" }, lang: "en", role: "bride", from: "x" }).title).toContain("19:00");
    expect([place("day_next", null), place("habit_new", null), place("habit_on", null), place("habit_in", null)]).toEqual(["/?go=day", "/?go=habits", "/?go=habits", "/?go=habits"]);
  });
});
