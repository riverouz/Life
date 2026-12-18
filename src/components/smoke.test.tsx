import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { FeastCard, IraqiDishes, PortionGuide } from "./care/Food";
import { TipStrip } from "./care/Tip";
import { NervesCard } from "./care/Wedding";
import { GroundingCard } from "./care/Worry";
import { ITEMS as WHATS_NEW_ITEMS } from "./today/WhatsNew";
import { hasCopy } from "@/lib/i18n";
import { BodyScanCard } from "./care/BodyScan";
import { ReframeCard } from "./care/Reframe";
import { PostureCard } from "./care/Posture";
import { FlightPath } from "./history/FlightPath";
import { PhaseCard } from "./workout/PhaseCard";
import { Welcome } from "./today/Welcome";
import { DEFAULT_SETTINGS } from "@/lib/actions";
import { DEFAULT_PREFS } from "@/lib/prefs";
import type { DayClock } from "@/lib/timeline";

const CLOCK: DayClock = { wake: "07:00", bed: "23:00", gym: "18:00", mealsPerDay: 2, mealsDone: 0 };
import { t as tr, type Key } from "@/lib/i18n";
import { CARDS, PLAN_TABS } from "./care/CareScreen";
import { ToolList } from "./ToolList";
import { WeddingHero } from "./today/clean/WeddingHero";
import { ProgressCard, TaskList, TodayTop } from "./today/clean/TodayCards";
import { PaceCard } from "./history/PaceCard";
import { WeightChart } from "./weight/WeightChart";

// Server-renders small cards that take plain props, to catch crashes and missing copy.
describe("cards render", () => {
  it("training phase card for every phase", () => {
    for (const left of [106, 40, 10, 0, -5]) {
      const html = renderToStaticMarkup(<PhaseCard left={left} />);
      expect(html).toContain("Training plan");
      expect(html).not.toContain("phase.");
    }
  });
  it("tip strip for every tab", () => {
    for (const tab of ["fuel", "mind", "sleep", "groom"] as const) {
      const html = renderToStaticMarkup(<TipStrip tab={tab} today="2026-12-11" />);
      expect(html).toContain("Bisbis&#x27;s tip");
    }
  });
  it("flight path from start to the wedding", () => {
    const html = renderToStaticMarkup(<FlightPath start="2026-12-01" wedding="2027-03-27" today="2026-12-11" />);
    expect(html).toContain("Day 11 of 116");
    expect(html).not.toContain("flight.");
    expect(renderToStaticMarkup(<FlightPath start="2027-03-27" wedding="2027-03-27" today="2026-12-11" />)).toBe("");
  });
  it("food and groom cards", () => {
    for (const html of [
      renderToStaticMarkup(<FeastCard today="2026-12-11" />),
      renderToStaticMarkup(<PortionGuide />),
      renderToStaticMarkup(<IraqiDishes />),
      renderToStaticMarkup(<NervesCard left={10} />),
      renderToStaticMarkup(<GroundingCard />),
      renderToStaticMarkup(<BodyScanCard />),
      renderToStaticMarkup(<ReframeCard />),
      renderToStaticMarkup(<PostureCard today="2026-12-11" />),
    ]) {
      expect(html.length).toBeGreaterThan(100);
      expect(html).not.toMatch(/(feast|nerves|portion|dish|ground|scan|reframe|posture)\.[a-z]/);
    }
  });
  it("welcome opens on the hello step", () => {
    const html = renderToStaticMarkup(
      <Welcome settings={{ ...DEFAULT_SETTINGS, journeyStart: "2026-12-01", updatedAt: "", dirty: 0 }} prefs={DEFAULT_PREFS} today="2026-12-11" />,
    );
    expect(html).toContain("Hi, I&#x27;m Bisbis.");
    expect(html).toContain("27 March 2027");
    expect(html).not.toMatch(/wel\.[a-z]/);
  });
  it("every Plan tab has a name in both languages and at least one card", () => {
    for (const tab of PLAN_TABS) {
      for (const lang of ["en", "ar"] as const) expect(tr(lang, `pTab.${tab}` as Key)).toBeTruthy();
      expect(CARDS[tab].length).toBeGreaterThan(0);
    }
  });
  it("every what's new item has words in both languages", () => {
    for (const item of WHATS_NEW_ITEMS) {
      expect(hasCopy(`new.${item.key}`) && hasCopy(`new.${item.key}.sub`), item.key).toBe(true);
    }
  });
  it("the top card shows the countdown, today's ring and the next thing, with no falcon", () => {
    const html = renderToStaticMarkup(
      <WeddingHero
        settings={{ ...DEFAULT_SETTINGS, journeyStart: "2026-12-01", weddingDate: "2027-03-27", updatedAt: "", dirty: 0 }}
        prefs={DEFAULT_PREFS}
        today="2026-12-12"
        done={2} total={5}
        next={{ key: "walk", emoji: "🚶", title: "Evening walk", time: "18:30", late: false }}
      />,
    );
    expect(html).toContain(">105<");
    expect(html).toContain("Wedding in");
    expect(html).toContain('id="saqr"');
    expect(html).toContain("2 of 5");
    expect(html).toContain("Next");
    expect(html).toContain("Evening walk");
    expect(html).toContain("18:30");
    expect(html).not.toContain("falcon");
    expect(html).not.toMatch(/(hero|clean|wedding|hb)\.[a-z]/);
    const late = renderToStaticMarkup(
      <WeddingHero settings={{ ...DEFAULT_SETTINGS, journeyStart: "2026-12-01", weddingDate: "2027-03-27", updatedAt: "", dirty: 0 }} prefs={DEFAULT_PREFS} today="2026-12-12" done={2} total={5} next={{ key: "walk", emoji: "🚶", title: "Evening walk", time: "18:30", late: true }} />,
    );
    expect(late).toContain("Still open");
    const done = renderToStaticMarkup(
      <WeddingHero settings={{ ...DEFAULT_SETTINGS, journeyStart: "2026-12-01", weddingDate: "2027-03-27", updatedAt: "", dirty: 0 }} prefs={DEFAULT_PREFS} today="2026-12-12" done={5} total={5} />,
    );
    expect(done).toContain("All done today");
  });
  it("in the final week the top card counts nights to the ring", () => {
    const settings = { ...DEFAULT_SETTINGS, journeyStart: "2026-12-01", weddingDate: "2027-03-27", updatedAt: "", dirty: 0 as const };
    const html = renderToStaticMarkup(<WeddingHero settings={settings} prefs={DEFAULT_PREFS} today="2027-03-22" hour={14} done={2} total={5} />);
    expect(html).toContain('data-final="1"');
    expect(html).toContain("Final week");
    expect(html).toContain("5 nights");
    expect(html.match(/data-s="past"/g)).toHaveLength(2);
    expect(html).toContain('data-s="now"');
    expect(html).toContain("2 of 5");
    const off = renderToStaticMarkup(<WeddingHero settings={settings} prefs={{ ...DEFAULT_PREFS, finalWeek: "off" }} today="2027-03-22" hour={14} done={2} total={5} />);
    expect(off).not.toContain("data-final");
    const one = renderToStaticMarkup(<WeddingHero settings={settings} prefs={DEFAULT_PREFS} today="2027-03-26" hour={14} done={2} total={5} />);
    expect(one).toContain("1 night<");
  });
  it("on the day itself the hero shows a word, not a number", () => {
    const html = renderToStaticMarkup(
      <WeddingHero settings={{ ...DEFAULT_SETTINGS, journeyStart: "2026-12-01", weddingDate: "2027-03-27", updatedAt: "", dirty: 0 }} prefs={DEFAULT_PREFS} today="2027-03-27" hour={22} done={5} total={5} />,
    );
    expect(html).toContain("wh-word");
  });
  it("the top bar, ring card and task list render", () => {
    const html = renderToStaticMarkup(
      <>
        <TodayTop greeting="Good morning" today="2026-12-12" left={105} wedding="2027-03-27" />
        <ProgressCard done={3} total={8} />
        <TaskList
          items={[
            { key: "h1", kind: "habit", done: false, emoji: "📖", title: "Read", onTap: () => {} },
            { key: "w", kind: "water", done: false, emoji: "💧", title: "Water", sub: "3 of 8", onTap: () => {}, counter: { onMinus: () => {}, canMinus: true, minusLabel: "less", plusLabel: "more", frac: 0.4 } },
            { key: "s", kind: "sleep", done: true, emoji: "😴", title: "Sleep", onTap: () => {} },
          ]}
          clock={CLOCK}
          tz="Asia/Baghdad"
          at="09:00"
        />
      </>,
    );
    expect(html).toContain("Good morning");
    expect(html).toContain("3 of 8");
    // Done rows fold into one line, closed until tapped.
    expect(html).toContain("task-fold");
    expect(html).not.toContain(">Sleep<");
    expect(html).not.toMatch(/clean\.[a-z]/);
  });
  it("two or more supplements share one row of chips", () => {
    const html = renderToStaticMarkup(
      <TaskList
        items={[
          { key: "h1", kind: "habit", done: false, emoji: "📖", title: "Read", onTap: () => {} },
          { key: "s1", kind: "supp", done: true, emoji: "💪", title: "Creatine", onTap: () => {} },
          { key: "s2", kind: "supp", done: false, emoji: "🌙", title: "Magnesium", onTap: () => {} },
        ]}
        clock={CLOCK}
        tz="Asia/Baghdad"
        at="09:00"
      />,
    );
    expect(html).toContain("Supplements");
    expect(html).toContain("1 of 2");
    expect(html.match(/class="supp-chip/g)).toHaveLength(2);
    expect(html).toContain('aria-checked="true"');
  });
  it("Today reads as the real day, with a now line and the next thing lit", () => {
    const html = renderToStaticMarkup(
      <TaskList
        items={[
          { key: "sleep", kind: "sleep", done: false, emoji: "😴", title: "Sleep", onTap: () => {} },
          { key: "gym", kind: "workout", done: false, emoji: "🏋️", title: "Workout", onTap: () => {} },
          { key: "walk", kind: "habit", done: false, emoji: "🚶", title: "Walk", time: "12:30", onTap: () => {} },
          { key: "w", kind: "water", done: false, emoji: "💧", title: "Water", onTap: () => {} },
        ]}
        clock={CLOCK}
        tz="Asia/Baghdad"
        at="10:15"
      />,
    );
    for (const p of ["All day", "Morning", "Afternoon", "Evening", "Now", "10:15", "12:30", "18:00"]) expect(html).toContain(p);
    expect(html.indexOf("Sleep")).toBeLessThan(html.indexOf("tl-now"));
    expect(html.indexOf("tl-now")).toBeLessThan(html.indexOf("Walk"));
    expect(html).toMatch(/tl-row[^"]*tl-past/);
    expect(html).toMatch(/tl-row[^"]*tl-next[^>]*>[\s\S]*?Walk/);
    expect(html).not.toMatch(/dayline\.[a-z]/);
  });
  it("Plan folds Food, Calm and Wedding into rows with names in both languages", () => {
    for (const tab of ["food", "calm", "wedding"] as const) {
      for (const c of CARDS[tab]) {
        expect(c.title, c.id).toBeTruthy();
        for (const lang of ["en", "ar"] as const) expect(tr(lang, c.title!), c.id).not.toBe(c.title);
      }
    }
    const html = renderToStaticMarkup(<ToolList tools={[{ id: "a", emoji: "🫧", title: "Breathe", render: () => null }]} />);
    expect(html).toContain("tool-row");
    expect(html).toContain("Breathe");
  });
  it("the wedding pace card renders a verdict, the weight line and both bars", () => {
    const html = renderToStaticMarkup(
      <PaceCard
        pace={{ verdict: "on", weight: { currentKg: 93.6, goalKg: 85, projectedKg: 85.4, goalOn: null, status: "on", reached: false }, sleep: { frac: 0.8, level: "good" }, habits: { frac: 0.6, level: "ok" } }}
        points={[{ day: "2026-12-01", kg: 95, avg: 95 }, { day: "2026-12-10", kg: 94, avg: 93.6 }]}
        startKg={100}
        start="2026-09-01"
        wedding="2027-06-01"
      />,
    );
    expect(html).toContain("On pace");
    expect(html).toContain("85.4");
    expect(html).toContain("pace-chart");
    expect(html).not.toMatch(/pace\.[a-z]/);
  });
  it("weight chart draws every point and labels the goal", () => {
    const points = [
      { day: "2026-10-01", kg: 97, avg: 97 },
      { day: "2026-11-20", kg: 95, avg: 95.4 },
      { day: "2026-12-10", kg: 94, avg: 94.2 },
    ];
    const html = renderToStaticMarkup(<WeightChart points={points} from="2026-11-15" goalKg={85} />);
    expect(html).toContain("Goal 85");
    expect((html.match(/<circle/g) ?? []).length).toBeGreaterThanOrEqual(3);
    expect(html).toContain("clipPath");
  });
});
