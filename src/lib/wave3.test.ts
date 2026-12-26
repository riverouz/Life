import { describe, expect, it } from "vitest";
import { filterArcadeGames, isCoopGame } from "./duo/arcade";
import { fold } from "./duo/chat";
import type { GameKind, Thing } from "./duo/types";
import { datesFromThings, jarNotesFromThings, nextSpinAngle, stakeFromThings } from "./duo/worldSync";
import { parseQuickLog } from "./quickParse";

const makeThing = (over: Partial<Thing>): Thing => ({
  id: "t-1",
  list: "jar",
  title: "",
  note: null,
  kind: null,
  who: null,
  day: null,
  done_at: null,
  done_by: null,
  at: "2026-12-26T10:00:00.000Z",
  ...over,
});

describe("Wave 3: QuickBar 2.0 parsing", () => {
  it("parses English and Iraqi Arabic tea, coffee, and nap entries", () => {
    expect(parseQuickLog("2 tea 1 coffee nap 25")).toEqual([
      { kind: "tea", count: 2, label: { en: "+2 tea", ar: "+2 شاي" } },
      { kind: "coffee", count: 1, label: { en: "+1 coffee", ar: "+1 قهوة" } },
      { kind: "nap", minutes: 25, label: { en: "25m nap", ar: "قيلولة 25د" } },
    ]);
    expect(parseQuickLog("كاسين شاي كوبين قهوة قيلولة")).toEqual([
      { kind: "tea", count: 2, label: { en: "+2 tea", ar: "+2 شاي" } },
      { kind: "coffee", count: 2, label: { en: "+2 coffee", ar: "+2 قهوة" } },
      { kind: "nap", minutes: 20, label: { en: "20m nap", ar: "قيلولة 20د" } },
    ]);
  });

  it("isolates task prefix so numeric words inside a todo do not log water", () => {
    const res = parseQuickLog("todo buy 2 water bottles");
    expect(res).toEqual([
      { kind: "task", title: "buy 2 water bottles", label: { en: "Task: buy 2 water bottles", ar: "مهمة: buy 2 water bottles" } },
    ]);
    const arRes = parseQuickLog("مهمة: شراء 3 ماي");
    expect(arRes).toEqual([
      { kind: "task", title: "شراء 3 ماي", label: { en: "Task: شراء 3 ماي", ar: "مهمة: شراء 3 ماي" } },
    ]);
  });

  it("parses combined multi-log lines cleanly without confusing tea with water", () => {
    const res = parseQuickLog("2 water 81.5kg slept 7.5h tea mood 4");
    expect(res.map((a) => a.kind)).toEqual(["water", "tea", "weight", "sleep", "mood"]);
  });
});

describe("Wave 3: worldSync helpers", () => {
  it("merges, dedupes, and sorts synced jar notes newest first", () => {
    const local = [
      { id: "a", body: "Old local", by: "Me", at: "2026-12-20T00:00:00Z" },
      { id: "b", body: "Shared local copy", by: "Me", at: "2026-12-21T00:00:00Z" },
    ];
    const things: Thing[] = [
      makeThing({ id: "b", list: "jar", title: "Synced win", note: "Partner", at: "2026-12-25T10:00:00Z" }),
      makeThing({ id: "c", list: "jar", title: "Newest note", note: "Partner", at: "2026-12-26T10:00:00Z" }),
      makeThing({ id: "d", list: "dates", title: "Ignore me", day: "2027-01-01" }),
    ];
    const out = jarNotesFromThings(things, local);
    expect(out.map((n) => n.id)).toEqual(["c", "b", "a"]);
    expect(out[1].body).toBe("Synced win");
  });

  it("merges synced milestone dates sorted chronologically", () => {
    const local = [{ id: "1", title: "Trip", day: "2027-05-01", icon: "✈️" }];
    const things: Thing[] = [
      makeThing({ id: "2", list: "dates", title: "Wedding", day: "2027-03-27", kind: "💍" }),
      makeThing({ id: "1", list: "dates", title: "Honeymoon", day: "2027-04-02", kind: "✈️" }),
    ];
    const out = datesFromThings(things, local);
    expect(out.map((d) => d.title)).toEqual(["Wedding", "Honeymoon"]);
    expect(out[0].icon).toBe("💍");
  });

  it("resolves exact weekly stake and falls back cleanly", () => {
    const things: Thing[] = [
      makeThing({ id: "stake-2026-12-19", list: "stakes", kind: "2026-12-19", title: "Old stake", at: "2026-12-19T00:00:00Z" }),
      makeThing({ id: "stake-2026-12-26", list: "stakes", kind: "2026-12-26", title: "Tea on loser", at: "2026-12-26T00:00:00Z" }),
    ];
    expect(stakeFromThings(things, "2026-12-26", "local")).toBe("Tea on loser");
    expect(stakeFromThings([], "2026-12-26", "local")).toBe("local");
  });

  it("lands deterministically under the top pointer across 5 consecutive spins", () => {
    const total = 6;
    const slice = 360 / total;
    let deg = 0;
    for (const idx of [0, 3, 5, 2, 4]) {
      deg = nextSpinAngle(deg, idx, total, 4);
      const centerAfter = ((idx * slice + slice / 2) + deg) % 360;
      expect(centerAfter).toBeCloseTo(0, 5);
    }
  });
});

describe("Wave 3: Arcade filters and Arabic search folding", () => {
  it("filters all, turn, versus, and coop games cleanly", () => {
    const all: GameKind[] = ["four", "dots", "wave", "corpse", "wordlock", "snap"];
    const turn = new Set<GameKind>(["four", "wave"]);
    expect(isCoopGame("wave")).toBe(true);
    expect(isCoopGame("four")).toBe(false);
    expect(filterArcadeGames(all, "all", turn)).toEqual(all);
    expect(filterArcadeGames(all, "turn", turn)).toEqual(["four", "wave"]);
    expect(filterArcadeGames(all, "coop", turn)).toEqual(["wave", "corpse", "snap"]);
    expect(filterArcadeGames(all, "versus", turn)).toEqual(["four", "dots", "wordlock"]);
  });

  it("folds Arabic letters consistently for Spotlight search", () => {
    expect(fold("إفطار").text).toBe(fold("افطار").text);
    expect(fold("صلاة").text).toBe(fold("صلاه").text);
  });
});
