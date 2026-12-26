import { describe, expect, it } from "vitest";
import { compactDoodle, etaRemaining, isLinkPost, isPinned, isWhisper, parseChecklist, parseEta, simplifyPoints } from "./chatExtras";
import type { Post } from "./types";

const post = (over: Partial<Post>): Post => ({
  id: "p1", author: "u1", kind: "text", body: "", photo: null, reply_to: null,
  meta: {}, created_at: "2026-12-25T10:00:00Z", gone_at: null, ...over,
});

describe("Phase 4 chat extras", () => {
  it("simplifies and compacts doodle strokes under meta byte limit", () => {
    const dense = Array.from({ length: 12 }, () => ({
      c: "#1b2445",
      pts: Array.from({ length: 100 }, (_, i): [number, number] => [i * 2, Math.sin(i / 5) * 40 + 100]),
    }));
    const simple = simplifyPoints(dense[0].pts, 3);
    expect(simple.length).toBeLessThan(dense[0].pts.length);
    const packed = compactDoodle(dense, 2800);
    expect(JSON.stringify(packed).length).toBeLessThanOrEqual(2800);
  });

  it("parses checklist items and ETA countdown accurately", () => {
    expect(parseChecklist({ items: [{ t: "Bread", done: false }, { t: "", done: true }, { t: "Tea", done: true }] }))
      .toEqual([{ t: "Bread", done: false }, { t: "Tea", done: true }]);
    const eta = parseEta({ eta: { mins: 20, at: "2026-12-25T10:00:00Z" } });
    expect(eta).not.toBeNull();
    const r = etaRemaining(eta!, Date.parse("2026-12-25T10:12:00Z"));
    expect(r.leftMin).toBe(8);
    expect(r.arrived).toBe(false);
    expect(etaRemaining(eta!, Date.parse("2026-12-25T10:25:00Z")).arrived).toBe(true);
  });

  it("identifies links, whispers, and pinned posts", () => {
    expect(isLinkPost(post({ body: "check https://example.com/hi" }))).toBe(true);
    expect(isLinkPost(post({ body: "no link here" }))).toBe(false);
    expect(isWhisper(post({ meta: { whisper: true } }))).toBe(true);
    expect(isPinned(post({ meta: { pinned: true } }))).toBe(true);
    expect(isPinned(post({ meta: { pinned: true }, gone_at: "2026-12-25T11:00:00Z" }))).toBe(false);
  });
});
