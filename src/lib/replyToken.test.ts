import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { makeToken, readToken } from "../../supabase/functions/duo-reply/token";
import { cleanQuick } from "./quick";

const USER = "11111111-2222-4333-8444-555555555555";

describe("reply pass", () => {
  it("opens for its owner until a week is over", async () => {
    const t = await makeToken(USER, "s3cret", 0);
    expect(await readToken(t, "s3cret", 6 * 86400_000)).toBe(USER);
    expect(await readToken(t, "s3cret", 8 * 86400_000)).toBeNull();
  });

  it("refuses a changed name, time, key or shape", async () => {
    const t = await makeToken(USER, "s3cret", 0);
    const [u, until, mac] = t.split(".");
    for (const bad of [`${u.replace("1", "9")}.${until}.${mac}`, `${u}.${Number(until) + 999}.${mac}`, `${u}.${until}.${mac}x`, `${t}.more`, `${u}.${until}`, "", null])
      expect(await readToken(bad, "s3cret", 0)).toBeNull();
    expect(await readToken(t, "other", 0)).toBeNull();
  });

  it("is the same file in both server functions", () => {
    const read = (f: string) => readFileSync(`supabase/functions/${f}/token.ts`, "utf8");
    expect(read("duo-push")).toBe(read("duo-reply"));
  });

  it("keeps a waiting reply's id, so it is not sent twice", () => {
    const log = { kind: "reply", day: "2026-12-26", text: "hi" };
    expect(cleanQuick([{ ...log, id: USER }])).toEqual([{ ...log, id: USER }]);
    expect(cleanQuick([{ ...log, id: "nope" }])).toEqual([log]);
  });
});
