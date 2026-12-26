import { describe, expect, it } from "vitest";
import { playCorpse } from "./corpse";
import { playDots } from "./dots";
import { playFlip } from "./flip";
import { playFour } from "./four";
import { playHearts } from "./hearts";
import { playSnap } from "./snap";
import type { Setup } from "./types";
import { playWave, wavePoints } from "./wave";
import { playWordLock, scoreGuess } from "./wordlock";

const setup: Setup = { seed: 42, first: "a", players: ["a", "b"] };

describe("Phase 5 game engines", () => {
  it("plays Pop-Out Four and detects win", () => {
    const f = playFour(setup, [
      { n: 0, user_id: "a", move: { c: 0, pop: 1 } },
      { n: 1, user_id: "b", move: { c: 1 } },
      { n: 2, user_id: "a", move: { popCol: 0 } },
    ]);
    expect(f.popOut).toBe(true);
    expect(f.cells[5 * 7 + 0]).toBeNull();
  });

  it("supports Dots 3x3 Blitz mode on q: 2", () => {
    const d = playDots(setup, [{ n: 0, user_id: "a", move: { l: 0, q: 2 } }]);
    expect(d.size).toBe(3);
  });

  it("scores Wavelength rounds deterministically", () => {
    expect(wavePoints(50, 50)).toBe(4);
    expect(wavePoints(50, 60)).toBe(3);
    expect(wavePoints(50, 68)).toBe(2);
    expect(wavePoints(50, 90)).toBe(0);
    const w = playWave(setup, [{ n: 0, user_id: "a", move: { clue: "Tea" } }, { n: 1, user_id: "b", move: { guess: 50 } }]);
    expect(w.current).toBe(1);
    expect(w.rounds[0].clue).toBe("Tea");
  });

  it("completes Half & Half blind drawing", () => {
    const c = playCorpse(setup, [
      { n: 0, user_id: "a", move: { half: 0, strokes: [{ c: "#000", pts: [[10, 10], [20, 170]] }], seam: [100, 160] } },
      { n: 1, user_id: "b", move: { half: 1, strokes: [{ c: "#000", pts: [[100, 5], [160, 120]] }] } },
    ]);
    expect(c.over).toBe(true);
    expect(c.together).toBe(true);
  });

  it("evaluates WordLock guesses accurately", () => {
    expect(scoreGuess("HEART", "EARTH")).toEqual(["near", "near", "near", "near", "near"]);
    expect(scoreGuess("HEART", "HEART")).toEqual(["hit", "hit", "hit", "hit", "hit"]);
    const base = playWordLock(setup, []);
    const done = playWordLock(setup, [
      { n: 0, user_id: "a", move: { word: base.target, lang: "en" } },
      { n: 1, user_id: "b", move: { word: "ZZZZZ" } },
      { n: 2, user_id: "b", move: { word: base.target } },
    ]);
    expect(done.over).toBe(true);
    expect(done.winner).toBe(0);
  });

  it("plays Hidden Hearts to completion", () => {
    const h = playHearts(setup, [
      { n: 0, user_id: "a", move: { place: [0, 1, 2, 3, 4, 5] } },
      { n: 1, user_id: "b", move: { place: [10, 11, 12, 13, 14, 15] } },
      { n: 2, user_id: "a", move: { shot: 10 } },
      { n: 3, user_id: "b", move: { shot: 30 } },
    ]);
    expect(h.phase).toBe("play");
    expect(h.hits[0]).toEqual([10]);
    expect(h.hits[1]).toEqual([]);
  });

  it("reveals Snap Match prompts after both players submit", () => {
    const sn = playSnap(setup, [
      { n: 0, user_id: "a", move: { note: "Lemon", emoji: "☀️" } },
      { n: 1, user_id: "b", move: { note: "Sun lamp", emoji: "✨" } },
    ]);
    expect(sn.current).toBe(1);
  });

  it("flips trapped discs in Pea Flip (6x6 Reversi)", () => {
    const fl = playFlip(setup, []);
    expect(fl.score).toEqual([2, 2]);
    expect(fl.legal.length).toBeGreaterThan(0);
    const next = playFlip(setup, [{ n: 0, user_id: "a", move: { i: fl.legal[0] } }]);
    expect(next.score[0]).toBe(4);
    expect(next.score[1]).toBe(1);
  });
});
