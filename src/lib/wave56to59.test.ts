import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import { duelPreviewShare } from "@/components/us/Duel";
import { backupDue, importBackup } from "./backup";
import { db } from "./db";
import { albumDays, dedupeById, safeAlbumDay } from "./duo/album";

describe("Waves 56–59 helpers and guards", () => {
  beforeEach(async () => {
    await db.habits.clear();
  });

  it("safeAlbumDay, dedupeById, and albumDays handle malformed timestamps and duplicates safely", () => {
    expect(safeAlbumDay("Asia/Baghdad", "not-a-date")).toBeNull();
    expect(safeAlbumDay("Asia/Baghdad", "2026-12-30T10:00:00.000Z")).toBe("2026-12-30");
    expect(dedupeById([{ id: "a", v: 1 }, { id: "b", v: 2 }, { id: "a", v: 3 }])).toEqual([
      { id: "a", v: 1 },
      { id: "b", v: 2 },
    ]);

    const days = albumDays(
      [],
      [],
      [
        { id: "bad", at: "corrupt", by: "u1", word: "sun|شمس", strokes: [] },
        { id: "ok", at: "2026-12-30T12:00:00.000Z", by: "u1", word: "cat|بزونة", strokes: [] },
      ],
      "Asia/Baghdad",
      {
        chat: [
          { id: "p-bad", at: "invalid", by: "u1", path: "a/b.jpg" },
          { id: "p-ok", at: "2026-12-30T13:00:00.000Z", by: "u1", path: "a/c.jpg" },
        ],
      },
    );
    expect(days).toHaveLength(1);
    expect(days[0].day).toBe("2026-12-30");
    expect(days[0].drawings.map((d) => d.id)).toEqual(["ok"]);
    expect(days[0].photos.map((p) => p.id)).toEqual(["p-ok"]);
  });

  it("duelPreviewShare returns 0.5 for null or zero totals and clamps lopsided ratios", () => {
    expect(duelPreviewShare(null)).toBe(0.5);
    expect(duelPreviewShare({ mine: 0, theirs: 0 })).toBe(0.5);
    expect(duelPreviewShare({ mine: 100, theirs: 0 })).toBe(0.38);
    expect(duelPreviewShare({ mine: 0, theirs: 100 })).toBe(0.62);
    expect(duelPreviewShare({ mine: 50, theirs: 50 })).toBe(0.5);
  });

  it("backupDue and importBackup guard malformed dates, null rows, and corrupt local updatedAt", async () => {
    expect(
      backupDue({ lastDay: null, startDay: "invalid", today: "2026-12-30", snoozedUntil: null, synced: false }),
    ).toBe(false);
    expect(
      backupDue({ lastDay: "2026-11-01", startDay: "2026-10-01", today: "2026-12-30", snoozedUntil: null, synced: false }),
    ).toBe(true);

    await db.habits.put({
      id: "h1",
      name: "Old",
      emoji: "💧",
      kind: "habit",
      sortOrder: 0,
      startDay: "2026-12-01",
      archived: false,
      updatedAt: "corrupt",
      dirty: 0,
    });

    const res = await importBackup({
      app: "life",
      version: 1,
      exportedAt: "2026-12-30T12:00:00.000Z",
      tables: {
        habits: [
          null as unknown as Record<string, unknown>,
          {
            id: "h1",
            name: "Recovered",
            emoji: "💧",
            kind: "habit",
            sortOrder: 0,
            startDay: "2026-12-01",
            archived: false,
            updatedAt: "2026-12-30T10:00:00.000Z",
          },
        ],
      },
    });
    expect(res.invalid).toBe(1);
    expect(res.updated).toBe(1);
    expect((await db.habits.get("h1"))?.name).toBe("Recovered");
  });
});
