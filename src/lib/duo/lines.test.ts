import { describe, expect, it } from "vitest";
import { isFace } from "@/components/us/pea/pea";
import { words } from "../../../supabase/functions/duo-push/words";
import { firstSeat, isFull, LONGEST, readSheet, stripGames, unread } from "./lines";
import { readyText, STORIES, storyFor, titleOf, whatOf } from "./stories";
import type { Strip } from "./types";

const strip = (over: Partial<Strip>): Strip => ({ id: "a", n: 0, by: 1, created_at: "2026-12-25T00:00:00Z", mine: null, theirs: null, theirs_in: false, put_at: null, done_at: null, my_marks: null, their_marks: null, ...over });
const four = [0, 1, 2, 3].map((l) => ({ f: "lol", l }));

describe("say it for me", () => {
  it("every scene has a place, words in both languages and lines that fit a bubble", () => {
    for (const s of STORIES) {
      expect(s.scenes).toHaveLength(4);
      for (const lang of ["en", "ar"] as const) {
        expect(titleOf(s, lang)).toBeTruthy();
        for (const x of s.scenes) {
          expect(whatOf(x, lang).length).toBeLessThanOrEqual(64);
          for (const r of x.say) {
            expect(isFace(r[0]), r[0]).toBe(true);
            for (const her of [true, false]) {
              const t = readyText(r, lang, her);
              expect(t.length, t).toBeLessThanOrEqual(LONGEST);
              expect(/[\u0600-\u06ff]/.test(t), t).toBe(lang === "ar");
              expect(t).not.toMatch(/[—–]|\.\.\./);
            }
          }
          expect(new Set(x.say.map((r) => r[1])).size).toBe(4);
        }
      }
    }
  });
  it("goes through every story before one comes again, the same way on both phones", () => {
    const n = STORIES.length, round = (from: number) => Array.from({ length: n }, (_, i) => STORIES.indexOf(storyFor("couple", from + i)));
    expect(new Set(round(0)).size).toBe(n);
    expect(new Set(round(n)).size).toBe(n);
    expect(storyFor("couple", 3)).toBe(storyFor("couple", 3));
  });
  it("lets each of them speak first in two of the four scenes", () => {
    for (const n of [0, 1, 7]) expect([0, 1, 2, 3].filter((i) => firstSeat(n, i) === 0)).toHaveLength(2);
  });
  it("keeps a half-written sheet and throws away what isn't one", () => {
    expect(readSheet('[{"f":"lol","l":2},{"f":"cry","t":"hello"},null,null]')).toEqual([{ f: "lol", l: 2 }, { f: "cry", t: "hello" }, null, null]);
    for (const bad of ["", "{}", "[1,2]", '[{"f":1},{"f":"a","l":9},{"l":1},"x"]']) expect(readSheet(bad)).toEqual([null, null, null, null]);
    expect(isFull(readSheet('[{"f":"lol","l":2},{"f":"cry","t":"  "},{"f":"lol","l":2},{"f":"lol","l":2}]'))).toBe(false);
    expect(isFull(four)).toBe(true);
  });
  it("stands among the games: waiting for me, for them, and ready to be read", () => {
    const m = [{ seat: 1, user_id: "her" }] as never;
    expect(stripGames([strip({ theirs_in: true, put_at: "2026-12-25T01:00:00Z" })], m)[0]).toMatchObject({ kind: "lines", first: "her", moves: 1, over_at: null, moved_at: "2026-12-25T01:00:00Z" });
    const done = strip({ mine: four, theirs: four, theirs_in: true, done_at: "2026-12-25T02:00:00Z" });
    expect(stripGames([done], m)[0]).toMatchObject({ moves: 2, over_at: "2026-12-25T02:00:00Z", winner: null });
    expect(unread([strip({}), done], () => false)).toBe(done);
    expect(unread([done], () => true)).toBeUndefined();
  });
  it("a push says what happened without a word of what is written", () => {
    expect(words({ kind: "game_move", info: { game: "lines" }, lang: "ar", role: "bride" }).body).toContain("على لسانك");
    expect(words({ kind: "game_over", info: { game: "lines" }, lang: "en" }).body).toBe("Your story is ready to read");
    expect(words({ kind: "poke", info: { game: "lines" }, lang: "en" }).body).toContain("Say it for me");
  });
});
