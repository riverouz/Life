import { afterEach, describe, expect, it, vi } from "vitest";
import { filterMachineSuggestions } from "@/components/workout/MachineSheet";
import { nowMinIn } from "./care";
import { nightView, notesToOpen } from "./duo/night";
import type { Night } from "./duo/types";

describe("Waves 64–67 helpers and guards", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.resetModules();
  });

  it("nowMinIn handles valid IANA timezones and safely falls back on invalid tz or Date", () => {
    const sample = new Date("2026-12-31T07:30:00.000Z"); // 10:30 in Asia/Baghdad (+3)
    expect(nowMinIn("Asia/Baghdad", sample)).toBe(10 * 60 + 30);

    const fallbackLocal = sample.getHours() * 60 + sample.getMinutes();
    expect(nowMinIn("Not/A_Zone", sample)).toBe(fallbackLocal);

    const badDateRes = nowMinIn("Asia/Baghdad", new Date("invalid"));
    expect(Number.isFinite(badDateRes) && badDateRes >= 0 && badDateRes < 1440).toBe(true);
  });

  it("drafts guards malformed localStorage payloads and clears unsentPhotos on clearDrafts", async () => {
    const store = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
      removeItem: (k: string) => void store.delete(k),
    });

    // Non-object JSON array should not crash or populate drafts
    store.set("life-drafts", JSON.stringify(["bad"]));
    vi.resetModules();
    const mod1 = await import("./drafts");
    expect(mod1.draft("note")).toBe("");

    // Malformed entry with non-finite timestamp should be ignored
    store.set("life-drafts", JSON.stringify({ ok: { v: "hi", at: Date.now() }, bad: { v: "old", at: "nope" } }));
    vi.resetModules();
    const mod2 = await import("./drafts");
    expect(mod2.draft("ok")).toBe("hi");
    expect(mod2.draft("bad")).toBe("");

    mod2.setDraft("temp", "abc");
    expect(mod2.draft("temp")).toBe("abc");
    mod2.unsentPhotos.set("p1", new Blob(["x"]));
    mod2.clearDrafts();
    expect(mod2.draft("temp")).toBe("");
    expect(mod2.unsentPhotos.size).toBe(0);
  });

  it("nightView and notesToOpen ignore malformed bed_at and note_at timestamps", () => {
    const now = new Date("2026-12-31T23:00:00");
    const night = "2026-12-31";
    const rows: Night[] = [
      { night, seat: 0, bed_at: "corrupt", up_at: null, note_at: "bad-note", post_id: null },
      { night, seat: 1, bed_at: new Date(now.getTime() - 30 * 60_000).toISOString(), up_at: null, note_at: new Date(now.getTime() - 4 * 3_600_000).toISOString(), post_id: null },
    ];
    const view = nightView(rows, 0, now);
    expect(view.mine).toBe(false);
    expect(view.theirs).toBe(true);

    const open = notesToOpen(rows, 1, now);
    expect(open).toEqual([]);

    const openPartner = notesToOpen(rows, 0, now);
    expect(openPartner).toHaveLength(1);
    expect(openPartner[0].seat).toBe(1);
  });

  it("filterMachineSuggestions filters by kind and folded bilingual text", () => {
    const items = [
      { name: "Treadmill", kind: "cardio" as const },
      { name: "Bench Press", kind: "strength" as const },
      { name: "Rowing Machine", kind: "cardio" as const },
    ];
    expect(filterMachineSuggestions(items, "", "cardio", "en").map((x) => x.name)).toEqual(["Treadmill", "Rowing Machine"]);
    expect(filterMachineSuggestions(items, "bench", "all", "en").map((x) => x.name)).toEqual(["Bench Press"]);
    expect(filterMachineSuggestions(items, "bench", "cardio", "en")).toEqual([]);
  });
});
