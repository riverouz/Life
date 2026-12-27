import { describe, expect, it } from "vitest";
import { coachDismissKey, pickCoachTip } from "./coach";
import type { Habit } from "./db";
import { summarizeRivalry, type GameTallyRow } from "./duo/arcade";
import type { Thing } from "./duo/types";
import { worldSummary } from "./duo/worldSync";
import { filterJournalByMood, type JournalLine } from "./journal";
import { computeJourneySummary } from "./journeySummary";
import { parseQuickLog } from "./quickParse";
import { Thieves } from "../components/us/pea/thieves";

const habit = (id: string, startDay = "2026-12-01"): Habit => ({
  id,
  name: id,
  emoji: "💧",
  kind: "habit",
  sortOrder: 0,
  startDay,
  archived: false,
  updatedAt: "2026-12-01T00:00:00Z",
  dirty: 0,
});

const thing = (overrides: Partial<Thing> & Pick<Thing, "id" | "list" | "title">): Thing => ({
  note: null,
  kind: null,
  who: "both",
  day: null,
  done_at: null,
  done_by: null,
  at: "2026-12-26T10:00:00Z",
  ...overrides,
});

describe("Wave 5 Quick-Log 4.0", () => {
  it("isolates English and Arabic journal/note lines from stray drink logs", () => {
    expect(parseQuickLog("note: drank 2 water today and felt great")).toEqual([
      {
        kind: "journal",
        text: "drank 2 water today and felt great",
        label: { en: "Note: drank 2 water today and fe…", ar: "ملاحظة: drank 2 water today and fe…" },
      },
    ]);
    expect(parseQuickLog("ملاحظة: شربت 2 ماي وطلعت امشي")).toEqual([
      {
        kind: "journal",
        text: "شربت 2 ماي وطلعت امشي",
        label: { en: "Note: شربت 2 ماي وطلعت امشي", ar: "ملاحظة: شربت 2 ماي وطلعت امشي" },
      },
    ]);
  });

  it("parses stand-ups numerically and standalone in English and Arabic and trims meal names", () => {
    expect(parseQuickLog("3 stands")).toMatchObject([{ kind: "stand", count: 3 }]);
    expect(parseQuickLog("2 وقوف")).toMatchObject([{ kind: "stand", count: 2 }]);
    expect(parseQuickLog("stood up")).toMatchObject([{ kind: "stand", count: 1 }]);
    expect(parseQuickLog("وقفت")).toMatchObject([{ kind: "stand", count: 1 }]);
    expect(parseQuickLog("ate salad 2 stand")).toMatchObject([
      { kind: "meal", dish: "salad" },
      { kind: "stand", count: 2 },
    ]);
  });
});

describe("Wave 5 Thieves stability", () => {
  it("consistently lets both Peas steal bites across 25 runs", () => {
    const box = [0, 0, 390, 440] as const;
    const at = { mid: 195, ground: 182, apart: 148, size: 0.7 };
    const dt = 1 / 60;
    for (let runIdx = 0; runIdx < 25; runIdx++) {
      const t = new Thieves("bride", "groom", box, at);
      const bites = () => (t as unknown as { bites: { x: number; up: boolean }[] }).bites;
      t.down = "bride";
      t.open = true;
      t.steal(t.L);
      const seen = new Set<string>();
      for (let time = 0; time < 120; time += dt) {
        t.step(dt, 1);
        for (const b of bites()) seen.add(`${b.up}${b.x < 195}`);
      }
      expect([...seen].sort(), `Run ${runIdx} missed a side`).toEqual(["falsetrue", "truefalse"]);
    }
  });
});

describe("Wave 5 Coach actions & dismissal key", () => {
  it("attaches 1-tap actions and builds per-day dismissal keys", () => {
    expect(coachDismissKey("2026-12-27", "sleep-debt")).toBe("life-coach:2026-12-27:sleep-debt");
    const sleepTip = pickCoachTip({
      month: 12,
      hour: 10,
      ramadan: false,
      workedOutToday: false,
      stepsToday: 2000,
      recentSleep: [5, 5.5, 7],
      sleepGoal: 7.5,
      waterCount: 3,
      waterGoal: 8,
      longestOpenStreak: 2,
    });
    expect(sleepTip?.action?.kind).toBe("calm");

    const waterTip = pickCoachTip({
      month: 12,
      hour: 14,
      ramadan: false,
      workedOutToday: true,
      stepsToday: 6000,
      recentSleep: [7.5, 8, 7.5],
      sleepGoal: 7.5,
      waterCount: 2,
      waterGoal: 8,
      longestOpenStreak: 2,
    });
    expect(waterTip?.action?.kind).toBe("water");
  });
});

describe("Wave 5 worldSummary, computeJourneySummary, journal filter & rivalry", () => {
  it("summarizes live Our World counters and next upcoming date", () => {
    const out = worldSummary({
      things: [
        thing({ id: "j1", list: "jar", title: "Love you" }),
        thing({ id: "d1", list: "dates", title: "Past trip", day: "2026-12-01", kind: "✈️" }),
        thing({ id: "d2", list: "dates", title: "Anniversary", day: "2026-12-30", kind: "💍" }),
        thing({ id: "d3", list: "dates", title: "Later", day: "2027-01-15", kind: "🎂" }),
      ],
      paired: true,
      localJar: [{ id: "j2", body: "Local note", by: "Me", at: "2026-12-25T10:00:00Z" }],
      localDates: [],
      roomStats: { games: 3, posts: 12, goals: 1, days: 8 },
      today: "2026-12-27",
    });
    expect(out.roomUnlocked).toBe(6);
    expect(out.roomTotal).toBe(6);
    expect(out.jarCount).toBe(2);
    expect(out.nextDate).toEqual({ title: "Anniversary", icon: "💍", daysLeft: 3 });
  });

  it("computes 30-day Journey summary skipping away days and unfinished today", () => {
    const h = habit("h1", "2026-11-28");
    const done = new Set(["2026-12-25", "2026-12-26"]);
    const summary = computeJourneySummary({
      today: "2026-12-27",
      habits: [h],
      doneFor: () => done,
      isAway: (d) => d === "2026-12-24",
      workoutDays: new Set(["2026-12-20", "2026-12-26", "2026-11-01"]),
      weights: [
        { day: "2026-12-01", weightKg: 82.0 },
        { day: "2026-12-27", weightKg: 80.5 },
      ],
      bestCurrentStreak: 5,
    });
    // Window: 2026-11-28..2026-12-27 (30 days), minus away (12-24) and unfinished today (12-27) = 28 eligible days, 2 done
    expect(summary.consistencyPct).toBe(Math.round((2 / 28) * 100));
    expect(summary.workouts30).toBe(2);
    expect(summary.weightDelta30).toBe(-1.5);
    expect(summary.bestCurrentStreak).toBe(5);
  });

  it("filters journal entries by mood bucket", () => {
    const lines: JournalLine[] = [
      { id: "1", day: "2026-12-27", text: "Great", mood: 5 },
      { id: "2", day: "2026-12-26", text: "Neutral", mood: 3 },
      { id: "3", day: "2026-12-25", text: "Tough", mood: 2 },
      { id: "4", day: "2026-12-24", text: "No mood", mood: null },
    ];
    expect(filterJournalByMood(lines, "all")).toHaveLength(4);
    expect(filterJournalByMood(lines, "good").map((l) => l.id)).toEqual(["1"]);
    expect(filterJournalByMood(lines, "low").map((l) => l.id)).toEqual(["3"]);
  });

  it("aggregates arcade rivalry scorecard metrics", () => {
    const rows: GameTallyRow[] = [
      { kind: "four", mine: 3, theirs: 1, draws: 1, total: 5, best_meld: null },
      { kind: "meld", mine: 0, theirs: 0, draws: 0, total: 4, best_meld: 3 },
      { kind: "dots", mine: 2, theirs: 2, draws: 0, total: 4, best_meld: 5 },
    ];
    const r = summarizeRivalry(rows);
    expect(r.mineTotal).toBe(5);
    expect(r.theirsTotal).toBe(3);
    expect(r.drawsTotal).toBe(1);
    expect(r.totalGames).toBe(13);
    expect(r.bestMeld).toBe(3);
    expect(r.topKind).toBe("four");
    expect(r.shareOf(rows[0])).toBe(75);
    expect(r.shareOf(rows[1])).toBe(50);
  });
});
