import { describe, expect, it } from "vitest";
import { FACE_FOR, isPair, isPose, PAIRS, POSES } from "@/components/us/pea/poses";
import { isFace } from "@/components/us/pea/pea";
import { POSE_NAMES } from "./poseNames";
import { atHand, keyOf, shown } from "./stickers";
import type { Post, Sticker } from "./types";

const sent = (meta: Record<string, unknown>, author = "me", kind: Post["kind"] = "sticker"): Post => ({ id: Math.random().toString(), author, kind, body: null, photo: null, meta, reply_to: null, created_at: "2026-12-26T10:00:00Z", gone_at: null });
const usual = ["love", "laugh", "kiss", "wink"];

describe("stickers", () => {
  it("gives every drawn one a name in both languages and a face an older Life knows", () => {
    for (const id of [...POSES, ...PAIRS]) {
      expect(isPose(id)).toBe(true);
      expect(isFace(FACE_FOR[id])).toBe(true);
      expect(POSE_NAMES[id][0]).toBeTruthy();
      expect(POSE_NAMES[id][1]).toMatch(/[\u0600-\u06ff]/);
    }
    expect(PAIRS.every(isPair)).toBe(true);
    expect([isPose("toString"), isPose(null), isPose("nothing")]).toEqual([false, false, false]);
    expect(new Set([...POSES, ...PAIRS]).size).toBe(26);
  });
  it("tells a photo, a pose and a face apart", () => {
    expect([keyOf({ face: "love", own: "x" }), keyOf({ face: "love", pose: "hug" }), keyOf({ face: "love" }), keyOf({})]).toEqual(["own:x", "pose:hug", "love", null]);
  });
  it("keeps what I send most at hand, and tea in the morning", () => {
    const posts = [sent({ face: "love", pose: "hug" }), sent({ face: "love", pose: "hug" }), sent({ face: "wink" }), sent({ face: "love", own: "gone" }), sent({ face: "cry" }, "them")];
    const there = (k: string) => k !== "own:gone";
    expect(atHand(posts, "me", usual, 14, there)).toEqual(["pose:hug", "wink", "love", "laugh"]);
    expect(atHand(posts, "me", usual, 7, there)).toEqual(["pose:tea", "pose:hug", "wink", "love"]);
    expect(atHand([], "me", usual, 23, there)).toEqual(["pose:night", "love", "laugh", "kiss"]);
  });
  it("shows the newest first and none that was taken away", () => {
    const x = (id: string, at: string, gone_at: string | null = null): Sticker => ({ id, seat: 0, photo: "p", face: null, w: 1, h: 1, at, gone_at });
    expect(shown([x("a", "1"), x("b", "3"), x("c", "2", "4")]).map((s) => s.id)).toEqual(["b", "a"]);
  });
});
