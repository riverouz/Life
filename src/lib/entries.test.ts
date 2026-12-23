import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import { db } from "./db";
import { getPrefs, listEntries, markSeen, putEntry, removeEntry, restoreEntry, updatePrefs } from "./entries";
import { DEFAULT_PREFS, normalizePrefs, shiftTime } from "./prefs";
import { exportBackup, importBackup } from "./backup";

beforeEach(async () => {
  await db.entries.clear();
});

describe("entries", () => {
  it("creates, lists newest first, deletes by flag and restores", async () => {
    const a = await putEntry({ kind: "gratitude", day: "2026-12-08", data: { text: "tea" } });
    await putEntry({ kind: "gratitude", day: "2026-12-09", data: { text: "sun" } });
    await putEntry({ kind: "journal", day: "2026-12-09", data: { text: "x" } });
    expect((await listEntries("gratitude")).map((e) => e.data.text)).toEqual(["sun", "tea"]);
    await removeEntry(a.id);
    expect((await listEntries("gratitude")).map((e) => e.data.text)).toEqual(["sun"]);
    expect((await db.entries.get(a.id))?.dirty).toBe(1); // the delete still has to sync
    await restoreEntry(a.id);
    expect(await listEntries("gratitude")).toHaveLength(2);
  });

  it("keeps a one-per-kind record under a fixed id", async () => {
    await putEntry({ id: "letter", kind: "letter", data: { text: "one" } });
    await putEntry({ id: "letter", kind: "letter", data: { text: "two" } });
    expect(await listEntries("letter")).toHaveLength(1);
    expect((await listEntries("letter"))[0].data.text).toBe("two");
  });

  it("round-trips through a backup", async () => {
    await putEntry({ kind: "drink", day: "2026-12-09", data: { what: "coffee", at: "09:10" } });
    const backup = await exportBackup();
    await db.entries.clear();
    const result = await importBackup(JSON.parse(JSON.stringify(backup)));
    expect(result.added).toBeGreaterThanOrEqual(1);
    expect(await listEntries("drink")).toHaveLength(1);
  });
});

describe("prefs", () => {
  it("fills defaults and survives junk", async () => {
    expect(await getPrefs()).toEqual(DEFAULT_PREFS);
    expect(normalizePrefs({ bedtime: "25:99", quiet: "yes", screenOffMin: 9999, fasting: { window: "20:4" } })).toMatchObject({
      bedtime: DEFAULT_PREFS.bedtime,
      quiet: false,
      screenOffMin: 180,
      fasting: { window: "16:8" },
    });
    expect(normalizePrefs(null)).toEqual(DEFAULT_PREFS);
    expect(normalizePrefs({ nightTint: false }).nightTint).toBe(false);
    expect(normalizePrefs({ nightTint: "no" }).nightTint).toBe(true);
  });

  it("merges updates and remembers what was celebrated once", async () => {
    await updatePrefs({ quiet: true });
    await updatePrefs((p) => ({ notify: { ...p.notify, water: true } }));
    const p = await getPrefs();
    expect(p.quiet).toBe(true);
    expect(p.notify.water).toBe(true);
    expect(p.notify.bedtime).toBe(true);
    expect(await markSeen("m100")).toBe(true);
    expect(await markSeen("m100")).toBe(false);
    expect((await getPrefs()).seen).toEqual(["m100"]);
  });

  it("shifts clock times across midnight", () => {
    expect(shiftTime("23:00", -45)).toBe("22:15");
    expect(shiftTime("00:20", -45)).toBe("23:35");
    expect(shiftTime("23:30", 60)).toBe("00:30");
  });
});

import type { SupabaseClient } from "@supabase/supabase-js";
import { syncOnce } from "./sync";

describe("sync when the server has no entries table yet", () => {
  it("skips it instead of failing everything else", async () => {
    const missing = { code: "PGRST205", message: "Could not find the table 'public.entries' in the schema cache" };
    const calls: string[] = [];
    const client = {
      from(name: string) {
        return {
          select() {
            const q = {
              gt: () => q,
              eq: () => q,
              order: () => q,
              limit: async () => (name === "entries" ? { data: null, error: missing } : { data: [], error: null }),
              range: async () => (name === "entries" ? { data: null, error: missing } : { data: [], error: null }),
            };
            return q;
          },
          async upsert() {
            calls.push(name);
            return { error: name === "entries" ? missing : null };
          },
        };
      },
    } as unknown as SupabaseClient;

    await putEntry({ kind: "gratitude", day: "2026-12-09", data: { text: "x" } });
    await expect(syncOnce(client)).resolves.toEqual({ missing: ["entries"], refused: 0 });
    expect(calls).toContain("entries"); // it tried, was told no, and moved on
  });
});
