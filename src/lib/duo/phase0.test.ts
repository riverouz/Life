import { describe, expect, it } from "vitest";
import { together } from "./chat";
import { nights } from "../health";
import { asBefore } from "./store";
import type { Post } from "./types";

const makePost = (id: string, author: string, created_at: string): Post => ({
  id,
  author,
  kind: "text",
  body: "hi",
  photo: null,
  meta: {},
  reply_to: null,
  created_at,
  gone_at: null,
});

describe("Phase 0 & 1 reliability fixes", () => {
  it("together() compares localDay in Asia/Baghdad instead of UTC getDate()", () => {
    // 23:55 UTC and 00:05 UTC are 02:55 and 03:05 Baghdad — across the 3 AM Baghdad day rollover? Wait:
    // localDay uses 3 AM Baghdad boundary: 23:50 UTC = 02:50 Baghdad (previous day), 00:10 UTC = 03:10 Baghdad (new day).
    const a = makePost("1", "u1", "2026-12-25T23:50:00Z");
    const b = makePost("2", "u1", "2026-12-25T23:55:00Z");
    expect(together(a, b)).toBe(true);
    const c = makePost("3", "u1", "2026-12-26T00:05:00Z");
    // 02:55 vs 03:05 in Baghdad are separated by 10m > or < PAUSE across localDay
    const b2 = makePost("2b", "u1", "2026-12-25T23:58:00Z");
    expect(together(b2, c)).toBe(false);
  });

  it("nights() preserves rem, light, awakeMin, efficiency and handles daytime sleep", () => {
    const out = nights([
      {
        startDate: "2026-12-24T22:00:00Z", // 01:00 Baghdad Dec 25
        endDate: "2026-12-25T05:00:00Z",   // 08:00 Baghdad Dec 25
        value: 420,
        stages: [
          { stage: "deep", durationMinutes: 90 },
          { stage: "rem", durationMinutes: 100 },
          { stage: "light", durationMinutes: 200 },
          { stage: "awake", durationMinutes: 30 },
        ],
      },
    ], "Asia/Baghdad");
    expect(out).toHaveLength(1);
    expect(out[0].deep).toBe(90);
    expect(out[0].rem).toBe(100);
    expect(out[0].light).toBe(200);
    expect(out[0].awakeMin).toBe(30);
    expect(out[0].efficiency).toBe(93);

    const daytime = nights([
      {
        startDate: "2026-12-25T10:00:00Z", // 13:00 Baghdad
        endDate: "2026-12-25T14:00:00Z",   // 17:00 Baghdad (4h -> long sleep)
        value: 240,
      },
    ], "Asia/Baghdad");
    expect(daytime).toHaveLength(1);
    expect(daytime[0].bedDay).toBe("2026-12-25");
    expect(daytime[0].bedMin).toBe(13 * 60);
  });

  it("asBefore() preserves identical object references with shallow equality fast path", () => {
    const r1 = { id: "a", body: "hi", meta: { k: 1 } };
    const r2 = { id: "b", body: "yo", meta: {} };
    const was = [r1, r2];
    const now = [{ id: "a", body: "hi", meta: { k: 1 } }, { id: "b", body: "yo", meta: {} }];
    expect(asBefore(was, now)).toBe(was);
    const changed = [{ id: "a", body: "hi", meta: { k: 1 } }, { id: "b", body: "changed", meta: {} }];
    const out = asBefore(was, changed);
    expect(out).not.toBe(was);
    expect(out[0]).toBe(r1);
    expect(out[1]).toBe(changed[1]);
  });
});
