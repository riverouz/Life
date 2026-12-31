import { describe, expect, it } from "vitest";
import { latestCacheVersion } from "@/components/settings/Diagnostics";
import { watchSyncWhen } from "@/components/settings/WatchSection";
import { isJournalEntryExpanded, toggleJournalEntryExpanded } from "@/components/history/JournalPanel";
import type { Key } from "./i18n";
import { buildMemoryArchiveHtml, decryptBackup } from "./cryptoBackup";
import { clockOf, readMeta } from "./duo/voice";
import { fitSize } from "./photoSize";
import { fittingsOf } from "./suit";

describe("Waves 60–63 helpers and guards", () => {
  it("fitSize guards non-finite/non-positive dimensions and clamps positive aspect ratios to >= 1px", () => {
    expect(fitSize(0, 100, 1280)).toEqual({ w: 0, h: 0 });
    expect(fitSize(100, -5, 1280)).toEqual({ w: 0, h: 0 });
    expect(fitSize(Number.NaN, 500, 1280)).toEqual({ w: 0, h: 0 });
    expect(fitSize(500, 500, 0)).toEqual({ w: 0, h: 0 });
    expect(fitSize(5000, 2, 100)).toEqual({ w: 100, h: 1 });
    expect(fitSize(2, 5000, 100)).toEqual({ w: 1, h: 100 });
  });

  it("clockOf and readMeta handle malformed values safely", () => {
    expect(clockOf(Number.NaN)).toBe("0:00");
    expect(clockOf(Number.POSITIVE_INFINITY)).toBe("0:00");
    expect(clockOf(-12)).toBe("0:00");
    expect(clockOf(65)).toBe("1:05");

    const empty = readMeta(null);
    expect(empty.secs).toBe(0);
    expect(empty.bars.length).toBeGreaterThan(0);

    const parsed = readMeta({ secs: 42, bars: [0, 50, 100, 999, -5, Number.NaN] });
    expect(parsed.secs).toBe(42);
    expect(parsed.bars).toEqual([0, 50, 100]);
  });

  it("buildMemoryArchiveHtml escapes quotes/HTML with dir=auto and decryptBackup rejects malformed payloads", async () => {
    const html = buildMemoryArchiveHtml({
      title: `My "Life" & 'Ours'`,
      date: "2026-12-31",
      summary: "1 note",
      notes: [{ day: "2026-12-30", text: `<script>"hi"</script>` }],
    });
    expect(html).toContain("&quot;Life&quot;");
    expect(html).toContain("&#39;Ours&#39;");
    expect(html).toContain("&lt;script&gt;&quot;hi&quot;&lt;/script&gt;");
    expect(html).toContain(`dir="auto"`);
    expect(html).toContain(`<small dir="ltr">2026-12-30</small>`);

    await expect(decryptBackup("not-json", "1234")).rejects.toThrow("Invalid backup format");
    await expect(decryptBackup(JSON.stringify({ v: 1, alg: "AES-GCM", salt: "!!!", iv: "AA==", data: "AA==" }), "1234")).rejects.toThrow("Invalid backup format");
    await expect(decryptBackup(JSON.stringify({ v: 1, alg: "AES-GCM", salt: "AA==", iv: "AA==", data: "AA==" }), "1234")).rejects.toThrow("Invalid backup format");
  });

  it("fittingsOf preserves 20..30 cm values matching parseFittingCm", () => {
    const rows = fittingsOf([
      { id: "f1", day: "2026-12-31", data: { chest: 25.4, waist: 20 } },
      { id: "f2", day: "2026-12-30", data: { chest: 19.9, waist: Number.NaN } },
    ]);
    expect(rows).toEqual([
      { id: "f2", day: "2026-12-30", chest: null, waist: null },
      { id: "f1", day: "2026-12-31", chest: 25.4, waist: 20 },
    ]);
  });

  it("latestCacheVersion sorts numerically and watchSyncWhen guards bad ISO/clock skew", () => {
    expect(latestCacheVersion([])).toBe("none");
    expect(latestCacheVersion(["other", "life-v9", "life-v131", "life-v89"])).toBe("life-v131");

    const t = (key: Key, vars?: Record<string, string | number>) => (vars?.n != null ? `${key}:${vars.n}` : key);
    expect(watchSyncWhen("bad-date", "Asia/Baghdad", t, 1_700_000_000_000)).toBe("");
    expect(watchSyncWhen(new Date(1_700_000_060_000).toISOString(), "Asia/Baghdad", t, 1_700_000_000_000)).toBe("ago.now");
    expect(watchSyncWhen(new Date(1_700_000_000_000 - 120_000).toISOString(), "Asia/Baghdad", t, 1_700_000_000_000)).toBe("ago.min:2");
  });

  it("isJournalEntryExpanded and toggleJournalEntryExpanded let users collapse auto-expanded search hits", () => {
    expect(isJournalEntryExpanded("j1", null, "calm", 2)).toBe(true);
    const afterClose = toggleJournalEntryExpanded("j1", true);
    expect(afterClose).toBe("-j1");
    expect(isJournalEntryExpanded("j1", afterClose, "calm", 2)).toBe(false);
    const afterOpen = toggleJournalEntryExpanded("j1", false);
    expect(afterOpen).toBe("j1");
    expect(isJournalEntryExpanded("j1", afterOpen, "", 10)).toBe(true);
  });
});
