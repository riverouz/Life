import { describe, expect, it } from "vitest";
import { byMonth, isFor, ownJobs, sharedJobs, toBring, toKeep } from "./jobs";
import { readMeta, toBars } from "./duo/voice";
import type { JobRow } from "./duo/types";
import { place, words } from "../../supabase/functions/duo-push/words";

const W = "2027-03-27";
const two = [{ seat: 0 as const, role: "groom" as const }, { seat: 1 as const, role: "bride" as const }];
const row = (r: Partial<JobRow> & { id: string }): JobRow => ({ title: null, who: null, day: null, done_at: null, done_by: null, gone_at: null, ...r });

describe("the wedding list", () => {
  it("starts with a name on every job", () => {
    const all = sharedJobs([], two, W);
    expect(all.length).toBe(16);
    expect(all.find((j) => j.id === "dress")?.who).toBe(1);
    expect(all.find((j) => j.id === "car")?.who).toBe(0);
    expect(all.find((j) => j.id === "guests")).toMatchObject({ who: "both", day: "2026-12-27", done: false });
  });
  it("takes what the two changed, and follows the wedding date for the rest", () => {
    const rows = [row({ id: "photo", who: "1", day: "2027-01-02" }), row({ id: "music", gone_at: "x" }), row({ id: "j-1", title: "Cake", who: "0", day: "2027-02-01", done_at: "x", done_by: 1 })];
    const all = sharedJobs(rows, two, "2027-04-27");
    expect(all.find((j) => j.id === "photo")).toMatchObject({ who: 1, day: "2027-01-02" });
    expect(all.some((j) => j.id === "music")).toBe(false);
    expect(all.find((j) => j.id === "j-1")).toMatchObject({ title: "Cake", who: 0, done: true, doneBy: 1 });
    expect(all.find((j) => j.id === "layout")?.day).toBe("2027-04-26");
  });
  it("goes in from one phone and comes back out", () => {
    const mine = { done: ["guests", "c-1", "old"], hidden: [], custom: [{ id: "c-1", title: "Hall", day: "2027-01-10" }] };
    expect(toBring(mine)).toEqual({ done: ["guests"], own: [{ id: "c-1", title: "Hall", day: "2027-01-10", done: true }] });
    const kept = toKeep(sharedJobs([row({ id: "j-a", title: "Hers", who: "1", day: W }), row({ id: "j-b", title: "Ours", who: "both", day: W, done_at: "x" })], two, W), 0);
    expect(kept.custom.map((c) => c.title)).toEqual(["Ours"]);
    expect(kept.done).toEqual(["j-b"]);
    expect(ownJobs(kept, "groom", W).find((j) => j.id === "j-b")?.done).toBe(true);
  });
  it("shows late first, then by month, and knows whose is whose", () => {
    const all = sharedJobs([], two, W), g = byMonth(all, "2027-01-20");
    expect(g[0]).toMatchObject({ key: "late", late: true });
    expect(g.slice(1).map((x) => x.key)).toEqual(["2027-01", "2027-02", "2027-03"]);
    expect(all.filter((j) => isFor(j, 0)).some((j) => j.id === "henna")).toBe(false);
  });
});

describe("voice messages", () => {
  it("keeps the shape of a quiet voice and never trusts what a post says", () => {
    const bars = toBars([0, 0.01, 0.04, 0.02], 4);
    expect(bars).toHaveLength(4);
    expect(Math.max(...bars)).toBe(99);
    expect(Math.min(...bars)).toBe(4);
    expect(toBars([], 3)).toEqual([4, 4, 4]);
    expect(readMeta({ secs: "x", bars: [5, "9", -1, 400, null] })).toEqual({ secs: 0, bars: [5, 9, 0] });
    expect(readMeta({ secs: 1e9 }).secs).toBeLessThan(400);
  });
  it("has words for the notifications", () => {
    expect(words({ kind: "voice", lang: "ar", role: "bride" }).body).toBe("أرسلت رسالة صوتية");
    expect(words({ kind: "job_done", lang: "ar", role: "groom", info: { job: "حجز المصوّر" } }).body).toBe("أنجز: حجز المصوّر");
    expect(words({ kind: "job_new", lang: "en", info: { job: "Rings ready", both: true } }).body).toBe("For you both: Rings ready");
    expect(place("job_new", null)).toBe("/?go=jobs");
    expect(place("voice", null)).toBe("/?go=chat");
  });
});
