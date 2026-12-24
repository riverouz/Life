import { describe, expect, it } from "vitest";
import { WORDS, countForm, say } from "./copy";
import { QUESTIONS, questionFor } from "./questions";
import { amount, duelScore, goalSteps, mealNow, revealState, slotAt, streak } from "./rules";
import type { Duel, Reveal } from "./types";

const reveal = (p: Partial<Reveal>): Reveal => ({ id: "r", kind: "meal", day: "2026-12-23", slot: "dinner", done: [], opened_at: null, created_at: "", ...p });

describe("words", () => {
  it("are all there in both languages, with the same blanks", () => {
    const blanks = (s: string) => [...s.matchAll(/\{\w+\}/g)].map((m) => m[0]).sort().join();
    for (const [key, w] of Object.entries(WORDS)) {
      for (const text of w.slice(1)) {
        expect(text, key).toMatch(/[\u0600-\u06ff]/);
        expect(blanks(text), key).toBe(blanks(w[0]));
      }
    }
  });
  it("has no dashes in the English", () => {
    for (const w of Object.values(WORDS)) expect(w[0]).not.toMatch(/[–—]/);
  });
  it("counts the way Arabic does", () => {
    const at = (n: number) => say("ar", `days.${countForm(n)}`);
    expect([1, 2, 3, 10, 11, 99, 100, 101, 102, 103, 111, 200].map((n) => at(n).split(" ")[0])).toEqual(
      ["يوم", "يومان", "أيام", "أيام", "يومًا", "يومًا", "يوم", "يوم", "يوم", "أيام", "يومًا", "يوم"]);
    expect([1, 2, 5, 38, 100].map((n) => say("ar", `flower.${countForm(n)}`))).toEqual(["زهرة", "زهرتان", "زهرات", "زهرة", "زهرة"]);
    expect([1, 2, 6, 20].map((n) => say("ar", `dish.${countForm(n)}`))).toEqual(["طبق", "طبقان", "أطباق", "طبقًا"]);
  });
  it("speaks to a woman where Arabic does", () => {
    expect(say("ar", "plate.shoot", {}, true)).toBe("التقطي الصورة");
    expect(say("ar", "back", {}, true)).toBe("رجوع");
    expect(say("en", "duel.left", { n: 3 })).toBe("3 days left");
  });
});

describe("question of the day", () => {
  it("is the same for one couple and day, and doesn't repeat inside a lap", () => {
    expect(questionFor("abc", "2026-12-23")).toEqual(questionFor("abc", "2026-12-23"));
    const lap = [...Array(QUESTIONS.length)].map((_, i) => questionFor("abc", new Date(Date.UTC(2026, 11, 1 + i)).toISOString().slice(0, 10)).en);
    expect(new Set(lap).size).toBe(QUESTIONS.length);
  });
});

describe("rules", () => {
  it("offers the plate of the hour", () => {
    expect([5, 12, 20, 1, 3].map(slotAt)).toEqual(["breakfast", "lunch", "dinner", "dinner", "snack"]);
    // Past midnight the dinner still belongs to the evening it was eaten in, so tonight's plate stays free.
    expect(mealNow("2026-12-25", 0)).toEqual({ day: "2026-12-24", slot: "dinner" });
    expect(mealNow("2026-12-25", 23)).toEqual({ day: "2026-12-25", slot: "dinner" });
    expect(mealNow("2026-12-25", 2)).toEqual({ day: "2026-12-25", slot: "snack" });
  });
  it("knows who is in", () => {
    expect(revealState(undefined, "me")).toBe("empty");
    expect(revealState(reveal({ done: ["them"] }), "me")).toBe("theirs");
    expect(revealState(reveal({ done: ["me"] }), "me")).toBe("mine");
    expect(revealState(reveal({ done: ["me", "them"], opened_at: "x" }), "me")).toBe("open");
  });
  it("moves the rope toward whoever leads and waits a day before closing", () => {
    const d = { id: "d", starts: "2026-12-16", metric: "steps" } as Duel;
    const days = [{ duel_id: "d", user_id: "me", day: "2026-12-16", value: 6000 }, { duel_id: "d", user_id: "them", day: "2026-12-16", value: 4000 }];
    const s = duelScore(d, days, "me", "2026-12-23");
    expect(s.pull).toBeCloseTo(0.66);
    expect([s.left, s.ended, s.closable]).toEqual([0, true, false]);
    expect(duelScore(d, [], "me", "2026-12-16").pull).toBe(0);
  });
  it("writes amounts", () => {
    expect(amount("steps", 41200)).toBe("41,200");
    expect(amount("sleep", 455)).toBe("7:35");
  });
  it("counts a streak through yesterday", () => {
    const r = (day: string) => reveal({ id: day, day, opened_at: "x" });
    expect(streak([r("2026-12-22"), r("2026-12-21"), r("2026-12-19")], "2026-12-23")).toBe(2);
  });
});

describe("adding to a goal", () => {
  it("goes in steps that suit its size", () => {
    expect([12, 30, 100, 500, 2_000, 100_000].map(goalSteps)).toEqual([[1], [1, 5], [1, 10], [1, 10], [10, 100], [1000, 10000]]);
  });
});
