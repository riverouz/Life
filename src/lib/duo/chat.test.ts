import { describe, expect, it } from "vitest";
import { canEdit, findIn, firstNew, lastRead, likeOf, magicOf, onlyEmoji, pieces, together } from "./chat";
import type { Post } from "./types";

const T0 = Date.parse("2026-12-24T12:00:00Z");
const p = (id: string, author: string, min: number, more: Partial<Post> = {}): Post => ({ id, author, kind: "text", body: id, photo: null, meta: {}, reply_to: null, created_at: new Date(T0 + min * 60_000).toISOString(), gone_at: null, ...more });

describe("what belongs together", () => {
  it("is one person going on, until a pause, the other one, or something that happened", () => {
    const a = p("a", "me", 0);
    expect(together(a, p("b", "me", 3))).toBe(true);
    expect(together(a, p("b", "you", 3))).toBe(false);
    expect(together(a, p("b", "me", 11))).toBe(false);
    expect(together(a, p("b", "me", 3, { kind: "game" }))).toBe(false);
    expect(together(undefined, a)).toBe(false);
  });
});

describe("who has read what", () => {
  const list = [p("a", "me", 0), p("b", "you", 1), p("c", "me", 2), p("d", "me", 3, { gone_at: "x" }), p("e", "me", 9), p("f", "me", 10, { waiting: true })];
  it("stands at my last message up to where they read", () => {
    const at = (min: number) => ({ read_at: new Date(T0 + min * 60_000).toISOString().replace("Z", "+00:00") });
    expect(lastRead(list, "me", at(3))).toBe("c");
    expect(lastRead(list, "me", at(60))).toBe("e");
    expect(lastRead(list, "me", at(-1))).toBeNull();
    expect(lastRead(list, "me", { read_at: null })).toBeNull();
    expect(lastRead(list, "me", undefined)).toBeNull();
  });
  it("marks the first new one from them, and nothing on a phone that never read", () => {
    expect(firstNew(list, "me", list[0].created_at)).toBe("b");
    expect(firstNew(list, "me", list[1].created_at)).toBeNull();
    expect(firstNew(list, "me", "")).toBeNull();
  });
});

it("lets me change my own words for a day, but not a note for the night", () => {
  const now = T0 + 3600_000;
  expect(canEdit(p("a", "me", 0), "me", now)).toBe(true);
  expect(canEdit(p("a", "you", 0), "me", now)).toBe(false);
  expect(canEdit(p("a", "me", 0, { meta: { night: "2026-12-23" } }), "me", now)).toBe(false);
  expect(canEdit(p("a", "me", 0, { kind: "photo" }), "me", now)).toBe(false);
  expect(canEdit(p("a", "me", 0), "me", T0 + 24 * 3600_000)).toBe(false);
});

it("shows emoji big only when there is nothing else", () => {
  expect(["❤️", "👍🏽", "👨‍👩‍👧 🇮🇶", "😂😂😂", "😂😂😂😂", "ok 👍", "12", "", null].map(onlyEmoji)).toEqual([1, 1, 2, 3, 0, 0, 0, 0, 0]);
});

it("finds web addresses, without the full stop behind them", () => {
  expect(pieces("see https://a.io/x?y=1. And www.b.com!")).toEqual([{ text: "see " }, { text: "https://a.io/x?y=1", href: "https://a.io/x?y=1" }, { text: ". And " }, { text: "www.b.com", href: "https://www.b.com" }, { text: "!" }]);
  expect(pieces("(https://a.io)")[1].text).toBe("https://a.io");
  expect(pieces("شوف https://a.io، حلو")[1].text).toBe("https://a.io");
  expect(pieces("javascript:alert(1)")).toEqual([{ text: "javascript:alert(1)" }]);
});

describe("searching", () => {
  it("reads Arabic the way it's typed", () => {
    expect(findIn("نحجز القاعة", "القاعه")).toEqual([5, 11]);
    expect(findIn("أَحِبُّكِ كثيرًا", "احبك")?.[0]).toBe(0);
    expect(findIn("Dress FITTING", "fitting")).toEqual([6, 13]);
    expect(findIn("abc", "x")).toBeNull();
    expect(findIn("abc", "  ")).toBeNull();
  });
  it("asks the server loosely and safely", () => {
    expect(likeOf("50%_\\")).toBe("%50\\%\\_\\\\%");
    expect(likeOf("القاعة")).toBe("%_لق_ع_%");
  });
});

it("knows the words that deserve more", () => {
  expect(["I love you", "love u ❤️", "أحبك", "احبج هواي", "miss you"].map(magicOf)).toEqual(Array(5).fill("love"));
  expect(["Congratulations!", "ألف مبروك", "🎉"].map(magicOf)).toEqual(Array(3).fill("party"));
  expect(["Good night", "تصبحين على خير", "تصبح على خير"].map(magicOf)).toEqual(Array(3).fill("night"));
  expect(["Do you love your car?", "I'd love a coffee", "حجزنا الموعد", null, "Is it a good nightclub"].map(magicOf)).toEqual(Array(5).fill(null));
});
