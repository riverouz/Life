import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PageHeader } from "./ui";
import { CountUp } from "./cinema/CountUp";
import { litCount, partHues, ringSegments, SegRing } from "./SegRing";
import { heroSkyAt } from "./today/clean/HeroArt";
import { heroCount } from "./today/clean/WeddingHero";
import { orderTasks } from "./today/clean/TodayCards";
import { statRows, weekScore } from "./history/StatsCard";
import { t as tr, type Key } from "@/lib/i18n";
import type { WeekStats } from "@/lib/insights";

describe("clean page header", () => {
  it("shows the title, a coloured chip and the big number with its tail", () => {
    const html = renderToStaticMarkup(<PageHeader title="Workout" figure={2} figureTail="/3" unit="gym days this week" scene="workout" />);
    expect(html).toContain('data-scene="workout"');
    expect(html).toContain("<h1");
    expect(html).toContain(">2<");
    expect(html).toContain("/3");
    expect(html).toContain("gym days this week");
    expect(html).toContain("ph-chip");
  });
  it("without a number there is no figure card", () => {
    const html = renderToStaticMarkup(<PageHeader title="Settings" noGear scene="settings" />);
    expect(html).toContain("Settings");
    expect(html).not.toContain("ph-card");
    expect(html).not.toContain('href="/settings"');
  });
  it("text figures like an emoji still render", () => {
    expect(renderToStaticMarkup(<PageHeader title="Care" figure="🙂" unit="today's mood" />)).toContain("🙂");
  });
  it("counters render their final value on the server", () => {
    expect(renderToStaticMarkup(<CountUp value={7.5} decimals={1} />)).toContain(">7.5<");
  });
});

describe("segmented ring", () => {
  it("splits the circle into evenly spaced arcs", () => {
    const segs = ringSegments(24);
    expect(segs).toHaveLength(24);
    expect(segs[0].from).toBeLessThan(segs[0].to);
    expect(segs[1].from).toBeGreaterThan(segs[0].to);
  });
  it("lights nothing at zero, at least one when started, all when full", () => {
    expect(litCount(0, 24)).toBe(0);
    expect(litCount(Number.NaN, 24)).toBe(0);
    expect(litCount(0.001, 24)).toBe(1);
    expect(litCount(0.5, 24)).toBe(12);
    expect(litCount(1.4, 24)).toBe(24);
  });
  it("splits the lit part into coloured shares, in order", () => {
    const out = partHues([{ value: 0.25, hue: "a" }, { value: 0, hue: "b" }, { value: 0.25, hue: "c" }], 8);
    expect(out).toEqual(["a", "a", null, null, null, null, null, null].map((x, i) => (i < 2 ? "a" : i < 4 ? "c" : x)));
    expect(partHues([{ value: Number.NaN, hue: "a" }], 4)).toEqual([null, null, null, null]);
    expect(partHues([{ value: 2, hue: "a" }], 3)).toEqual(["a", "a", "a"]);
  });
  it("renders its label and its centre", () => {
    const html = renderToStaticMarkup(<SegRing value={0.5} label="half"><b>50%</b></SegRing>);
    expect(html).toContain("half");
    expect(html).toContain("50%");
  });
});

describe("wedding hero", () => {
  it("follows the clock: day, golden hour, night", () => {
    expect(heroSkyAt(10)).toBe("day");
    expect(heroSkyAt(17)).toBe("dusk");
    expect(heroSkyAt(6)).toBe("dusk");
    expect(heroSkyAt(23)).toBe("night");
    expect(heroSkyAt(2)).toBe("night");
  });
  it("counts days first, then other units, and gives a word on the last day", () => {
    expect(heroCount(105, 0, "2026-12-12", "2027-03-27", 3)).toEqual({ unit: "days", big: "105" });
    const next = heroCount(105, 1, "2026-12-12", "2027-03-27", 3);
    expect(next.unit).not.toBe("days");
    expect(Number(next.big)).toBeGreaterThan(0);
    expect(heroCount(1, 0, "2027-03-26", "2027-03-27", 3).big).toBeNull();
  });
});

describe("task list order", () => {
  it("puts open items first and keeps their order", () => {
    const out = orderTasks([
      { k: "a", done: true },
      { k: "b", done: false },
      { k: "c", done: false },
    ]);
    expect(out.map((x) => x.k)).toEqual(["b", "c", "a"]);
  });
});

describe("week stats rows", () => {
  const week: WeekStats = {
    from: "2026-12-07",
    to: "2026-12-13",
    habitsDone: 9,
    habitsPossible: 12,
    waterGoalDays: 3,
    waterDays: 5,
    moodAvg: null,
    sleepAvg: 6.8,
    healthyMeals: 0,
    mealsLogged: 0,
    workouts: 2,
    weightAvg: null,
  };
  for (const lang of ["en", "ar"] as const) {
    it(`gives four bars with real words in ${lang}`, () => {
      const rows = statRows(week, 3, (k: Key, v) => tr(lang, k, v));
      expect(rows.map((r) => r.key)).toEqual(["habits", "water", "sleep", "gym"]);
      expect(rows[0].frac).toBeCloseTo(0.75);
      expect(rows[2].frac).toBeCloseTo(0.85);
      for (const r of rows) {
        expect(r.label).not.toMatch(/clean\./);
        expect(r.value).not.toMatch(/clean\./);
        expect(r.frac).toBeGreaterThanOrEqual(0);
        expect(r.frac).toBeLessThanOrEqual(1);
      }
    });
  }
  it("an empty week doesn't divide by zero", () => {
    const rows = statRows({ ...week, habitsPossible: 0, habitsDone: 0, waterDays: 0, waterGoalDays: 0, sleepAvg: null, workouts: 0 }, 0, (k: Key, v) => tr("en", k, v));
    for (const r of rows) expect(r.frac).toBe(0);
    expect(rows[1].value).toBe("—");
    expect(weekScore({ ...week, habitsPossible: 0, habitsDone: 0, waterDays: 0, waterGoalDays: 0, sleepAvg: null, workouts: 0 }, 0, (k: Key, v) => tr("en", k, v))).toBe(0);
  });
  it("the week score is the average of the four bars", () => {
    const rows = statRows(week, 3, (k: Key, v) => tr("en", k, v));
    const avg = Math.round((rows.reduce((s, r) => s + r.frac, 0) / 4) * 100);
    expect(weekScore(week, 3, (k: Key, v) => tr("en", k, v))).toBe(avg);
  });
});

describe("wedding readiness pill", () => {
  it("shows the score and the change on the countdown", async () => {
    const { ReadyPill } = await import("./today/clean/Readiness");
    const html = renderToStaticMarkup(
      <ReadyPill ready={{ score: 72, change: 5, lift: "sleep", parts: [{ id: "sleep", value: 0.8, avg: 6.4, n: 6 }, { id: "habits", value: 0.6, avg: 0.6, n: 7 }] }} />,
    );
    expect(html).toContain("wh-ready");
    expect(html).toContain(">72<");
    expect(html).toContain('data-up="1"');
  });
});
