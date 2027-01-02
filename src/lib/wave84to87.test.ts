import { describe, expect, it } from "vitest";
import { canEdit, firstNew } from "./duo/chat";
import { etaRemaining, parseEta, simplifyPoints } from "./duo/chatExtras";
import { toFill } from "./duo/fill";
import { playCorpse } from "./duo/games/corpse";
import { lineOn, LINES } from "./duo/games/dots";
import { flipsFor, legalFlips } from "./duo/games/flip";
import { dropRow, fourLine } from "./duo/games/four";
import { heavesOf, rope } from "./duo/games/tug";
import type { Setup } from "./duo/games/types";
import { lettersFor, playDraw, playMeld } from "./duo/games/words";
import { parseJarNotes, pickRandomNote } from "./duo/jar";
import { readMove, readPost } from "./duo/live";
import { missionFor } from "./duo/mission";
import { barOf } from "./duo/now";
import { offerOf } from "./duo/offer";
import { buildPulsePattern } from "./duo/pulse";
import { questionFor } from "./duo/questions";
import type { Post } from "./duo/types";

const SETUP: Setup = { seed: 42, first: "u1", players: ["u1", "u2"] };

describe("Waves 84–87 hardening & regressions", () => {
  it("playCorpse sanitizes invalid seam coords and malformed strokes", () => {
    const st = playCorpse(SETUP, [
      {
        n: 0,
        user_id: "u1",
        move: {
          half: 0,
          seam: ["bad", Number.NaN],
          strokes: [null, { c: "#000", w: -1, pts: [[1, 2], [3, 4]] }, { c: "#000", pts: [[10, 20], [30, 40]] }],
        },
      },
    ]);
    expect(st.seam).toEqual([120, 180]);
    expect(st.top).toHaveLength(1);
    expect(st.turn).toBe(1);
  });

  it("dots lineOn, flip bounds, four bounds, and tug non-finite guards hold", () => {
    expect(lineOn(-1, 5)).toBe(false);
    expect(lineOn(LINES, 5)).toBe(false);
    expect(lineOn(0.5, 5)).toBe(false);
    expect(lineOn(0, 3)).toBe(true);

    expect(flipsFor([], -1, 0)).toEqual([]);
    expect(legalFlips([], 0)).toEqual([]);

    expect(dropRow(Array(42).fill(null), -1)).toBe(-1);
    expect(dropRow(Array(42).fill(null), 7)).toBe(-1);
    expect(fourLine(Array(42).fill(null), -1)).toEqual([]);
    expect(fourLine(Array(42).fill(null), 99)).toEqual([]);

    const [h1, h2] = heavesOf(Number.NaN, Number.NaN);
    expect(Number.isFinite(h1) && Number.isFinite(h2)).toBe(true);
    expect(rope(Number.NaN, 5)).toBe(0);
    expect(rope(5, Number.POSITIVE_INFINITY)).toBe(0);
  });

  it("words lettersFor, playDraw unknown-side guard, and playMeld done break hold", () => {
    expect(lettersFor({ long: [5], start: "ap" }, -4)).toBe("");
    expect(lettersFor({ long: [5], start: "ap" }, Number.NaN)).toBe("");
    expect(lettersFor({ long: [5], start: "ap" }, 2)).toBe("a");

    const draw = playDraw(SETUP, [
      { n: 0, user_id: "u1", move: { round: 0, strokes: [{ c: 0, w: 9, p: [10, 10, 20, 20] }] } },
      { n: 1, user_id: null, move: { round: 0, sys: "guess", text: "cat", ok: true } },
    ]);
    expect(draw.round).toBe(0);
    expect(draw.guesses).toHaveLength(0);

    const meld = playMeld(SETUP, [
      { n: 0, user_id: "u1", move: { sys: "open", round: 0, same: true } },
      { n: 1, user_id: "u1", move: { sys: "open", round: 0, same: false } },
    ]);
    expect(meld).toEqual({ round: 0, done: true });
  });

  it("duo chat, chatExtras, fill, jar, and live guard malformed inputs", () => {
    const p: Post = {
      id: "11111111-1111-1111-1111-111111111111",
      author: "u2",
      kind: "text",
      body: "hi",
      photo: null,
      meta: {},
      reply_to: null,
      created_at: "2026-12-30T10:00:00Z",
      gone_at: null,
    };
    expect(firstNew([p], "u1", "not-a-date")).toBeNull();
    expect(canEdit(p, "u2", Number.NaN)).toBe(false);

    expect(simplifyPoints([[Number.NaN, 1], [0, 0], [10, 10]], -1)).toEqual([[0, 0], [10, 10]]);
    expect(parseEta({ eta: { mins: 10, at: "bad-date" } })).toBeNull();
    expect(etaRemaining({ mins: 10, at: "2026-12-30T10:00:00Z" }, Number.NaN).leftMin).toBeGreaterThanOrEqual(0);

    expect(toFill({ title: "goal.walk", unit: "km" }, [{ km: Number.NaN, steps: -100 }, { km: 3 }], Number.NaN)).toBe(3);

    const notes = parseJarNotes(JSON.stringify([{ id: "n1", body: "sweet" }]));
    expect(notes).toHaveLength(1);
    expect(notes[0].by).toBe("Me");
    expect(pickRandomNote(notes, () => 99)?.id).toBe("n1");
    expect(pickRandomNote(notes, () => Number.NaN)?.id).toBe("n1");

    expect(readPost({ id: "11111111-1111-1111-1111-111111111111", kind: "text", body: "ok" }, "u1", Number.NaN)).not.toBeNull();
    expect(readMove({ game: "g1", n: 0, move: { c: 1 } }, "u1", [{ id: "g1", kind: "four", seed: 1, first: "u1", moves: 0, over_at: null, winner: null, created_at: "2026-12-30T00:00:00Z", moved_at: "2026-12-30T00:00:00Z" }], [], Number.NaN)).not.toBeNull();
  });

  it("missionFor, barOf, offerOf, pulse, and questionFor handle edge inputs", () => {
    expect(missionFor("couple-1", "bad-day").id).toBeTruthy();
    expect(missionFor("couple-1", "1960-01-01").id).toBeTruthy();

    expect(barOf("steps", Number.NaN, 1000)).toBe(0);
    expect(barOf("steps", 4000, Number.NaN, Number.NaN)).toBe(0.5);

    const pre2026 = offerOf({ today: "2025-12-26", days: [], duels: [], me: "u1", seen: [] });
    expect(pre2026?.stake).toBeTruthy();

    expect(buildPulsePattern([Number.NaN, 100, 350, Number.POSITIVE_INFINITY])).toEqual([90, 250, 90]);
    expect(questionFor("couple-1", "invalid-day").en).toBeTruthy();
  });
});
